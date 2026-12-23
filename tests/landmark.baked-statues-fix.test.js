// What the review of the sculpted statues asked for: no dots in the shade of the sun (the fixed shadow filter), a pool of
// light at the foot of every lit statue, shoulders without joints in the figure kit, a cast without gaps between its
// two sizes of cell, and seven statues as sculpts of their own, whose bodies keep their share of the triangles.
import { describe, it, expect, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ShaderChunk } from 'three';
import { applyShaderPatches } from '../src/render/sky/patches.js';
import { FloodPools, POOL_RANGE } from '../src/world/landmark/pools.js';
import { createKit } from '../src/world/landmark/kit/index.js';
import { drawFigure } from '../src/world/landmark/kit/figure/index.js';
import { fuse } from '../src/world/landmark/kit/figure/fuse.js';
import { drawSculpt } from '../src/world/landmark/sculpt.js';
import { openSculpt } from '../src/world/landmark/sculptFormat.js';
import { GROUPS, statueModel } from '../src/cities/spb/landmarks/summer-garden/statuary.js';
import { SPECS } from '../src/cities/spb/landmarks/summer-garden/specs.js';
import * as architecture from '../src/cities/spb/landmarks/summer-garden-statues-architecture.js';
import * as flora from '../src/cities/spb/landmarks/summer-garden-statues-flora.js';
import * as navigation from '../src/cities/spb/landmarks/summer-garden-statues-navigation.js';
import * as pomona from '../src/cities/spb/landmarks/summer-garden-statues-pomona.js';
import * as sincerity from '../src/cities/spb/landmarks/summer-garden-statues-sincerity.js';
import * as justice from '../src/cities/spb/landmarks/summer-garden-statues-justice.js';
import * as truth from '../src/cities/spb/landmarks/summer-garden-statues-truth.js';
import * as vertumnus from '../src/cities/spb/landmarks/summer-garden-statues-vertumnus.js';
import * as alexanderColumn from '../src/cities/spb/landmarks/alexander-column.js';
import * as bankBridge from '../src/cities/spb/landmarks/bank-bridge.js';
import * as egyptianBridge from '../src/cities/spb/landmarks/egyptian-bridge.js';
import * as lionBridge from '../src/cities/spb/landmarks/lion-bridge.js';
import * as nicholasMonument from '../src/cities/spb/landmarks/nicholas-monument.js';
import { makeGrid } from '../scripts/horse-tamers/lib/mesh.js';
import { sampleBand, refineVertices } from '../scripts/horse-tamers/lib/mesh.js';
import { castSplit } from '../scripts/garden-statues/lib/cast.js';

vi.setConfig({ testTimeout: 180000 }); // the clay is cast here, on machines that have other work

const k = createKit();

describe('the shadow filter', () => {
  it('replaces the turned samples of three.js, whose turn changes from pixel to pixel', () => {
    expect(applyShaderPatches().shadowFilter).toBe(true);
    const src = ShaderChunk.shadowmap_pars_fragment;
    expect(src).toContain('shadow = vwShadowFilter( shadowMap, shadowMapSize, shadowCoord.xyz, shadowRadius );');
    const sun = src.slice(src.indexOf('float getShadow( sampler2DShadow shadowMap, vec2'), src.indexOf('vwShadowFilter( shadowMap, shadowMapSize') + 200);
    expect(sun).not.toContain('interleavedGradientNoise( gl_FragCoord');
  });
});

describe('the pools of light under the statues', () => {
  const lamp = () => {
    const live = new Set();
    return {
      live,
      addSource(o) {
        const s = { ...o, update: (v) => Object.assign(s, v), remove: () => live.delete(s) };
        live.add(s);
        return s;
      },
    };
  };
  const model = (over = {}) => ({
    meta: { flood: { color: '#FFE6C4', pool: { radius: 3, intensity: 5 } }, anchors: [{ x: 2, z: -1 }, { x: 5, z: 4 }] },
    frame: { x: 100, z: 50, y: 0.15, sin: 0, cos: 1 }, shown: 'near', distance: 20, radius: 6, ...over,
  });

  it('come with the floodlights, one for every statue, and go with them, with the distance and with the model', () => {
    const pools = new FloodPools(), light = lamp(), m = model();
    pools.update(light, [m], 0);
    expect(light.live.size).toBe(0);
    pools.update(light, [m], 0.5);
    expect(light.live.size).toBe(2);
    for (const s of light.live) {
      expect(s.intensity).toBeCloseTo(2.5, 5);
      expect(s.radius).toBe(3);
      expect(s.color).toBe(0xffe6c4);
      expect(Number.isFinite(s.x + s.y + s.z)).toBe(true);
    }
    pools.update(light, [m], 1);
    for (const s of light.live) expect(s.intensity).toBe(5);
    m.distance = POOL_RANGE + m.radius + 1;
    pools.update(light, [m], 1);
    expect(light.live.size).toBe(0);
    m.distance = 20;
    pools.update(light, [m], 1);
    expect(light.live.size).toBe(2);
    m.shown = null; // in its winter case, or taken away
    pools.update(light, [m], 1);
    expect(light.live.size).toBe(0);
  });

  it('are made again for a new lamp system, and leave nothing behind', () => {
    const pools = new FloodPools(), a = lamp(), b = lamp(), m = model();
    pools.update(a, [m], 1);
    pools.update(b, [m], 1);
    expect(b.live.size).toBe(2);
    pools.update(null, [m], 1);
    pools.update(b, [m], 1);
    pools.dispose();
    pools.update(null, [], 0);
    expect(pools.lit.size).toBe(0);
  });

  it('lanterns of a model are lamps: at their glass, seen or not, without a pool', () => {
    const pools = new FloodPools(), light = lamp();
    const m = model({ meta: { flood: { color: '#FFE4C0' }, lamps: [{ x: 1, y: 3.9, z: 2, I: 75, R: 22 }] }, shown: null });
    pools.update(light, [m], 1);
    expect(light.live.size).toBe(1);
    const [s] = light.live;
    expect(s).toMatchObject({ raw: true, intensity: 75, radius: 22 });
    expect(s.y).toBeCloseTo(4.05, 5);
    for (const { meta } of [bankBridge, lionBridge, egyptianBridge, alexanderColumn, nicholasMonument]) {
      expect(meta.lamps.length).toBe(meta.id === 'lion-bridge' ? 2 : 4);
      for (const l of meta.lamps) {
        expect(l.y).toBeGreaterThan(3);
        expect(l.y).toBeLessThan(9);
        expect(Math.hypot(l.x, l.z)).toBeLessThan(meta.radius);
      }
    }
  });

  it('every statue of the garden has one', () => {
    for (const { meta } of [flora, pomona, vertumnus, truth, sincerity, architecture, navigation, justice]) {
      expect(meta.flood.pool.radius).toBeGreaterThan(2);
      expect(meta.anchors.length).toBe(1);
    }
  });
});

describe('flesh without joints (kit/figure/fuse.js)', () => {
  const figure = (o = {}) => { const g = k.geo({ lod: 'near' }); g.mat(k.M.statueMarble); g.figure({ h: 1.9, detail: 'high', robe: false, seed: 2, ...o }); return g; };
  const normalAt = (g, i) => [g.nrm[i * 3], g.nrm[i * 3 + 1], g.nrm[i * 3 + 2]];

  it('joins two crossing tubes: normals of both agree at the seam, no triangle is added, nothing far away moves', () => {
    const g = k.geo({ lod: 'near' });
    g.mat(k.M.statueMarble);
    const ball = (x, r) => {
      const from = g.nv;
      for (let j = 0; j <= 24; j++) for (let i = 0; i <= 48; i++) {
        const a = (j / 24) * Math.PI, b = (i / 48) * Math.PI * 2, n = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)];
        g.vert(x + n[0] * r, 1 + n[1] * r, n[2] * r, n[0], n[1], n[2], 0, 0);
      }
      return [from, g.nv];
    };
    const a = ball(0, 0.1), b = ball(0.13, 0.08), before = Array.from(g.pos.slice(0, g.nv * 3)), ni = g.ni;
    expect(fuse(g, [{ a, b, k: 0.03 }])).toBeGreaterThan(20);
    expect(g.ni).toBe(ni);
    let worst = 1, still = 0;
    for (let i = a[0]; i < a[1]; i++) {
      const p = [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]], n = normalAt(g, i);
      expect(Math.hypot(...n)).toBeCloseTo(1, 4);
      const move = Math.hypot(p[0] - before[i * 3], p[1] - before[i * 3 + 1], p[2] - before[i * 3 + 2]);
      expect(move).toBeLessThan(0.0125);
      if (before[i * 3] < 0) { expect(move).toBe(0); still++; }
      // where the vertex lies on the seam, the nearest vertex of the other ball looks the same way
      if (Math.abs(Math.hypot(before[i * 3] - 0.13, before[i * 3 + 1] - 1, before[i * 3 + 2]) - 0.08) > 0.002) continue;
      let q = -1, d = Infinity;
      for (let j = b[0]; j < b[1]; j++) { const l = Math.hypot(g.pos[j * 3] - p[0], g.pos[j * 3 + 1] - p[1], g.pos[j * 3 + 2] - p[2]); if (l < d) { d = l; q = j; } }
      if (d < 0.004) worst = Math.min(worst, n[0] * g.nrm[q * 3] + n[1] * g.nrm[q * 3 + 1] + n[2] * g.nrm[q * 3 + 2]);
    }
    expect(still).toBeGreaterThan(200);
    expect(worst).toBeGreaterThan(0.8); // 0.2 at the bare crossing of the two balls
  });

  it('keeps a figure whole: finite, unit normals, the same figure every time', () => {
    for (const o of [{}, { female: true }, { female: true, mantle: { wrap: 'hips' } }, { child: true, h: 1 }]) {
      const g = figure(o), h = figure(o);
      expect(g.ni).toBe(h.ni);
      for (let i = 0; i < g.nv * 3; i++) if (!Number.isFinite(g.pos[i]) || g.pos[i] !== h.pos[i]) throw new Error(`position ${i}`);
      for (let i = 0; i < g.nv; i++) if (Math.abs(Math.hypot(...normalAt(g, i)) - 1) > 0.01) throw new Error(`normal ${i}`);
    }
  });
});

describe('the figures of the garden that stand on the kit', () => {
  const kit = Object.keys(SPECS).map(Number).filter((i) => SPECS[i].k === 's' && !SPECS[i].sculpt);
  const one = (i, lod) => {
    const g = GROUPS.find((q) => q.ids.includes(i)), m = statueModel(g.key), a = m.meta.anchors[g.ids.indexOf(i)];
    return { a, mesh: m.build(k, { lod, quality: 1, dayOfYear: 180, sculpt: () => null }).finish() };
  };

  it('are whole at both levels: finite, with unit normals', () => {
    expect(kit.length).toBeGreaterThan(20);
    const keys = new Set(kit.map((i) => GROUPS.find((q) => q.ids.includes(i)).key));
    for (const key of keys) for (const lod of ['near', 'mid']) {
      const { mesh } = one(GROUPS.find((q) => q.key === key).ids.find((i) => kit.includes(i)), lod), P = mesh.attributes.position, N = mesh.attributes.normal;
      expect(P.every(Number.isFinite), key).toBe(true);
      const u = N.BYTES_PER_ELEMENT === 4 ? 1 : N.BYTES_PER_ELEMENT === 2 ? 32767 : 127, w = Math.round(N.length / (P.length / 3));
      let off = 0;
      for (let v = 0; v < N.length; v += w) { const l = Math.hypot(N[v], N[v + 1], N[v + 2]) / u; if (!(l > 0.9 && l < 1.1)) off++; }
      expect(off, `${key} ${lod}`).toBe(0);
    }
  });

  it('wear a cloth that covers the thigh it lies on, bent or not', () => {
    // the same figure with and without its sash, looked at from the front: on the side the cloth hangs to, between its roll
    // and its hem, one never sees the flesh (the kit's cloth used to be torn by the forward thigh)
    for (const i of kit.filter((j) => SPECS[j].mantle && SPECS[j].mantle.wrap && SPECS[j].robe === 'none')) {
      const s = SPECS[i], w = s.mantle.wrap, side = s.mantle.over === 'R' ? -1 : 1;
      const front = (o) => {
        const g = k.geo({ lod: 'near' });
        g.mat(k.M.statueMarble);
        drawFigure(g, { h: 2, female: !!s.f, robe: 'none', detail: 'high', build: s.build, ...o }, s.pose);
        return (x, y) => {
          let z = -9;
          for (let t = 0; t < g.ni; t += 3) {
            const [a, b, c] = [g.idx[t] * 3, g.idx[t + 1] * 3, g.idx[t + 2] * 3], P = g.pos;
            const d = (P[b] - P[a]) * (P[c + 1] - P[a + 1]) - (P[c] - P[a]) * (P[b + 1] - P[a + 1]);
            if (Math.abs(d) < 1e-12) continue;
            const u = ((x - P[a]) * (P[c + 1] - P[a + 1]) - (P[c] - P[a]) * (y - P[a + 1])) / d, v = ((P[b] - P[a]) * (y - P[a + 1]) - (x - P[a]) * (P[b + 1] - P[a + 1])) / d;
            if (u >= 0 && v >= 0 && u + v <= 1) z = Math.max(z, P[a + 2] + u * (P[b + 2] - P[a + 2]) + v * (P[c + 2] - P[a + 2]));
          }
          return z;
        };
      };
      const bare = front({}), clad = front({ mantle: s.mantle });
      let seen = 0, torn = 0;
      for (let y = w.hem + w.slant * 0.5 + 0.05; y < 0.47; y += 0.012) for (let x = 0.04; x < 0.11; x += 0.012) {
        const z = bare(side * x * 2, y * 2);
        if (z < 0) continue; // beside the thigh
        seen++;
        if (clad(side * x * 2, y * 2) < z + 0.001) torn++;
      }
      expect(seen, `statue ${i}`).toBeGreaterThan(10);
      expect(torn, `statue ${i}`).toBe(0);
    }
  });
});

describe('the cast in two sizes of cell (scripts/garden-statues/lib/cast.js)', () => {
  it('closes over the plane between them: every edge has its two sides, and the volume is right', async () => {
    // a ball with a rough skin and a thin ring on it, cut by the plane
    const field = (x, y, z) => {
      const skin = Math.hypot(x, y, z) - 0.1 + 0.004 * Math.sin(x * 260) * Math.sin(y * 240) * Math.sin(z * 250);
      return Math.min(skin, Math.hypot(Math.hypot(x - 0.1, z) - 0.05, y - 0.003) - 0.0045) * 0.7;
    };
    const pool = {
      async run(jobs, done) {
        jobs.forEach((make, i) => {
          const m = make();
          if (m.op === 'sample') { const b = sampleBand(field, m.grid, m.roots, m.opts); done({ keys: [...b.keys()], arrays: [...b.values()], evals: b.evals }, i); return; }
          const nrm = new Float32Array(m.pos.length);
          refineVertices(field, m.pos, m.grad, nrm, 0, nrm.length / 3, m.opts);
          done({ pos: m.pos, nrm }, i);
        });
      },
    };
    const bounds = [-0.16, -0.13, -0.16, 0.17, 0.13, 0.16];
    expect(makeGrid(bounds, 0.005).h).toBe(0.005);
    for (const split of [0, 0.021]) {
      const m = await castSplit(pool, { bounds, cell: 0.005, split });
      expect(m.dropped).toBe(0);
      expect(m.seam).toBeGreaterThan(100);
      const edges = new Map();
      let volume = 0;
      for (let i = 0; i < m.idx.length; i += 3) {
        const t = [m.idx[i], m.idx[i + 1], m.idx[i + 2]], [a, b, c] = t.map((v) => m.pos.subarray(v * 3, v * 3 + 3));
        for (let e = 0; e < 3; e++) { const q = `${t[e]},${t[(e + 1) % 3]}`; edges.set(q, (edges.get(q) || 0) + 1); }
        volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
      }
      for (const [q, n] of edges) { const [a, b] = q.split(','); expect(edges.get(`${b},${a}`)).toBe(n); }
      expect(volume).toBeGreaterThan(0.0041);
      expect(volume).toBeLessThan(0.0044);
    }
  });
});

describe('Flora, Vertumnus, Pomona, Truth, Sincerity, Architecture, Navigation and Justice', () => {
  const DIR = fileURLToPath(new URL('../src/cities/spb/landmarks/summer-garden/sculpts/', import.meta.url));
  for (const [name, index, model] of [['flora', 49, flora], ['pomona', 42, pomona], ['vertumnus', 41, vertumnus], ['truth', 35, truth], ['sincerity', 36, sincerity],
    ['architecture', 54, architecture], ['navigation', 55, navigation], ['justice', 31, justice]]) {
    it(`${name}: a model of its own, made from its own clay, within the budget, with a face that keeps its triangles`, async () => {
      expect(SPECS[index].sculpt).toBe(name);
      expect(GROUPS.filter((g) => g.ids.includes(index)).map((g) => g.key)).toEqual([name]);
      expect(model.meta.id).toBe(`summer-garden-statues-${name}`);
      const recipe = JSON.parse(readFileSync(`${DIR}${name}.sculpt.json`, 'utf8'));
      expect(recipe.source).toContain(`scripts/garden-statues/statues/${name}.js`);
      expect(existsSync(fileURLToPath(new URL(`../scripts/garden-statues/statues/${name}.js`, import.meta.url)))).toBe(true);
      const face = recipe.regions.filter((r) => ['face', 'brow', 'eyes', 'nose', 'mouth', 'chin'].includes(r.name)).map((r) => r.box);      // whole or in rows
      const all = recipe.regions.map((r) => r.box), within = (boxes, c) => boxes.some((b) => c.every((v, q) => v >= b[q] && v <= b[q + 3]));
      for (const [level, most, least] of [['near', 60000, 5000], ['lite', 26000, 2000], ['mid', 9000, 500]]) {
        const s = await openSculpt(new Uint8Array(readFileSync(`${DIR}${name}.${level}.vws`)));
        expect(s.triangles).toBeLessThanOrEqual(most);
        expect(s.bounds[4]).toBeCloseTo(recipe.height, 1);
        expect(s.bounds[1]).toBeGreaterThan(-0.01); // it stands on the pedestal, nothing hangs into it
        let n = 0, rest = 0;
        for (let t = 0; t < s.idx.length; t += 3) {
          const c = [0, 1, 2].map((q) => (s.pos[s.idx[t] * 3 + q] + s.pos[s.idx[t + 1] * 3 + q] + s.pos[s.idx[t + 2] * 3 + q]) / 3);
          if (within(face, c)) n++;
          if (!within(all, c)) rest++;
        }
        expect(n, `${level} face`).toBeGreaterThan(least);
        // the body outside the regions: Vertumnus once came down to 269 triangles at the middle level, a figure of folded paper
        expect(rest, `${level} body`).toBeGreaterThan(s.triangles * 0.1);
      }
    });
  }

  it('Justice of the garden is not Justice of the monument to Nicholas I, though both files are called justice', async () => {
    const theirs = (await import('../src/cities/spb/landmarks/nicholas-monument/sculpts/justice.far.js')).default, ours = (await import('../src/cities/spb/landmarks/summer-garden/sculpts/justice.far.js')).default;
    const heights = [theirs, ours, theirs].map((far) => { const g = k.geo({ lod: 'far' }); g.mat(k.M.statueMarble); return drawSculpt(g, {}, 'justice', { far }).bounds[4]; });
    expect(heights[1]).toBeCloseTo(1.9, 1);
    expect(Math.abs(heights[0] - heights[1])).toBeGreaterThan(0.05);
    expect(heights[2]).toBe(heights[0]);
  });

  it('are not one another: their outlines differ', async () => {
    const outline = async (name) => {
      const s = await openSculpt(new Uint8Array(readFileSync(`${DIR}${name}.mid.vws`))), rows = Array.from({ length: 24 }, () => [Infinity, -Infinity]);
      for (let i = 0; i < s.count; i++) {
        const r = rows[Math.min(23, Math.max(0, Math.floor((s.pos[i * 3 + 1] / s.bounds[4]) * 24)))];
        r[0] = Math.min(r[0], s.pos[i * 3]);
        r[1] = Math.max(r[1], s.pos[i * 3]);
      }
      return rows.flat();
    };
    const all = await Promise.all(['flora', 'pomona', 'vertumnus', 'ceres', 'truth', 'sincerity', 'architecture', 'navigation', 'justice'].map(outline));
    for (let a = 0; a < all.length; a++) for (let b = a + 1; b < all.length; b++) {
      // a row without a vertex of its own (a coarse slab) says nothing
      const d = all[a].map((v, i) => Math.abs(v - all[b][i])).filter(Number.isFinite), mean = d.reduce((s, v) => s + v, 0) / d.length;
      expect(d.length).toBeGreaterThan(36);
      expect(mean).toBeGreaterThan(0.02);
    }
  });
});
