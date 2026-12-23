// The Summer Garden statues: the split into group models, the dossier coverage, variety and the winter cases.
import { describe, it, expect } from 'vitest';
import { GROUPS, STATUES, statueModel, winterOf } from '../src/cities/spb/landmarks/summer-garden/statuary.js';
import { SPECS } from '../src/cities/spb/landmarks/summer-garden/specs.js';
import { STATUE_INFO } from '../src/cities/spb/landmarks/summer-garden/statues.js';
import { meta as fenceMeta } from '../src/cities/spb/landmarks/summer-garden.js';
import * as ceres from '../src/cities/spb/landmarks/summer-garden-statues-ceres.js';
import { createKit } from '../src/world/landmark/kit/index.js';
import { buildLandmark } from '../src/world/landmark/build.js';

const N = STATUE_INFO.length;

describe('Summer Garden statues', () => {
  it('the groups hold every dossier position exactly once', () => {
    expect(N).toBe(91);
    expect(STATUES.length).toBe(N);
    const seen = new Array(N).fill(0);
    for (const g of GROUPS) for (const i of g.ids) seen[i]++;
    expect(seen.every((c) => c === 1)).toBe(true);
    expect(new Set(GROUPS.map((g) => g.key)).size).toBe(GROUPS.length);
  });

  it('each group model has its own anchor and a radius that covers its statues', () => {
    const ids = new Set();
    for (const g of GROUPS) {
      const { meta } = statueModel(g.key);
      expect(meta.id).toBe(`summer-garden-statues-${g.key}`);
      ids.add(meta.id);
      expect(meta.clear.length).toBe(g.ids.length);
      for (const c of meta.clear) expect(Math.hypot(c.x, c.z) + 1).toBeLessThan(meta.radius);
      // small enough for streaming: no group spans the whole garden
      expect(meta.radius).toBeLessThan(60);
      expect(Number.isFinite(meta.at.e) && Number.isFinite(meta.at.n)).toBe(true);
    }
    expect(ids.size).toBe(GROUPS.length);
  });

  it('every position has its own carving, and no two neighbours are the same statue', () => {
    for (let i = 0; i < N; i++) {
      expect(SPECS[i], `spec ${i}`).toBeTruthy();
      expect(['s', 'b', 'g', 'v']).toContain(SPECS[i].k);
    }
    const key = (i) => JSON.stringify(SPECS[i]);
    for (let i = 0; i < N; i++) {
      for (let j = i + 1; j < N; j++) {
        const a = STATUE_INFO[i], b = STATUE_INFO[j];
        if (Math.hypot(a.x - b.x, a.z - b.z) > 12) continue;
        // the cast-iron vases by the Coffee House door are a matching pair, as cast
        if (SPECS[i].k === 'v' && SPECS[j].k === 'v') continue;
        expect(key(i) === key(j), `${i} ${a.name} and ${j} ${b.name} are carved alike`).toBe(false);
      }
    }
  });

  it('the sex of each figure follows the dossier', () => {
    for (let i = 0; i < N; i++) {
      const s = SPECS[i], r = STATUE_INFO[i];
      if (s.k === 'g' || s.k === 'v' || (r.sex !== 'm' && r.sex !== 'f')) continue;
      expect(!!s.f, `${i} ${r.name}`).toBe(r.sex === 'f');
    }
  });

  it('Ceres keeps her proportions, sickle and raised shoulder across all her levels', async () => {
    const record = STATUE_INFO.find((r) => r.ls === 24);
    const { meta } = ceres;
    expect(meta.anchors).toHaveLength(1);
    expect(meta.anchors[0]).toMatchObject({ x: 0, z: 0, yaw: STATUES[43][4] });
    const yaw = meta.anchors[0].yaw * Math.PI / 180;
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    // with the winter case over her
    expect(meta.height).toBeGreaterThan(record.pedestal.h + record.size.h);
    for (const [lod, quality, off] of [['near', 1, 0], ['near', 0.5, 0], ['mid', 1, 0], ['far', 1, 0.05]]) {
      const res = await buildLandmark({ city: 'spb', id: meta.id, module: ceres, sidecar: null, lod, quality, dayOfYear: 180 });
      expect(res.missing).toEqual([]);
      const p = res.main.attributes.position;
      let top = 0, front = 0, back = 0, sickle = 0, sleeve = 0;
      for (let i = 0; i < p.length; i += 3) {
        const y = p[i + 1] - record.pedestal.h;
        if (y < 0.001) continue;
        top = Math.max(top, y);
        const x = p[i] * cos - p[i + 2] * sin;
        const z = p[i] * sin + p[i + 2] * cos;
        front = Math.max(front, z);
        back = Math.min(back, z);
        if (y > 1.05 && y < 1.26) sickle = Math.min(sickle, x);
        if (y > 1.2 && y < 1.45) sleeve = Math.max(sleeve, x);
      }
      expect(Math.abs(top - record.size.h)).toBeLessThan(0.01);
      expect(Math.abs(sleeve - sickle - record.size.w)).toBeLessThan(0.02 + off);
      expect(Math.abs(front - back - record.size.d)).toBeLessThan(0.02);
      expect(meta.anchors[0].w).toBeGreaterThan(sleeve - sickle);
    }
  });

  it('the winter case replaces the entire figure of Ceres', async () => {
    const kit = createKit();
    const record = STATUE_INFO.find((r) => r.ls === 24);
    const g = ceres.build(kit, { lod: 'near', dayOfYear: 10 });
    let foot = Infinity, top = 0, stone = 0;
    for (let i = 0; i < g.nv; i++) {
      if (g.mt[i * 4] === kit.KIND.marble || g.mt[i * 4] === kit.KIND.stone) stone++;
      foot = Math.min(foot, g.pos[i * 3 + 1]);
      top = Math.max(top, g.pos[i * 3 + 1]);
    }
    // the case stands on the ground and takes in her pedestal (the photograph of the Crown fountain)
    expect(stone).toBe(0);
    expect(foot).toBeCloseTo(0);
    expect(top).toBeGreaterThan(record.pedestal.h + record.size.h);
    // nothing is downloaded for her in winter
    expect(ceres.sculpts({ lod: 'near', quality: 1, dayOfYear: 10 })).toEqual([]);
  });

  it('the wooden cases go on in late October and come off in the second half of April', () => {
    expect(winterOf({})).toBe(false);
    expect(winterOf({ dayOfYear: 180 })).toBe(false);
    expect(winterOf({ dayOfYear: 285 })).toBe(false);
    expect(winterOf({ dayOfYear: 310 })).toBe(true);
    expect(winterOf({ dayOfYear: 20 })).toBe(true);
    expect(winterOf({ dayOfYear: 125 })).toBe(false);
    expect(winterOf({ dayOfYear: 180, winter: true })).toBe(true);
  });

  it('every position is an anchor for the trellis niches, and the models are rebuilt on the case dates', () => {
    let n = 0;
    for (const g of GROUPS) {
      const { meta } = statueModel(g.key);
      expect(meta.anchors.length).toBe(g.ids.length);
      // the two vases by the Coffee House are planted in the middle of May and emptied in the middle of October
      expect(meta.seasons).toEqual(g.key === 'i' ? [112, 135, 288, 297] : [112, 297]);
      // the case dates are where winterOf changes
      expect(winterOf({ dayOfYear: meta.seasons[0] - 1 })).toBe(true);
      expect(winterOf({ dayOfYear: meta.seasons[0] })).toBe(false);
      expect(winterOf({ dayOfYear: meta.seasons.at(-1) - 1 })).toBe(false);
      expect(winterOf({ dayOfYear: meta.seasons.at(-1) })).toBe(true);
      for (const [j, a] of meta.anchors.entries()) {
        expect(a.kind).toBe('statue');
        expect(a.w).toBeGreaterThanOrEqual(0.66);
        expect(a.w).toBeLessThanOrEqual(1.5);
        // any direction: each statue looks at its own alley (tests/landmark.garden-fit.test.js checks them)
        expect(Number.isFinite(a.yaw) && a.yaw >= -180 && a.yaw <= 180).toBe(true);
        expect(a.yaw).toBe(STATUES[g.ids[j]][4]);
        n++;
      }
    }
    expect(n).toBe(STATUES.length);
  });

  it('the fence model keeps its anchor and no longer spans the statues', () => {
    expect(fenceMeta.at).toEqual({ e: 1031.27, n: 909.42 });
    expect(fenceMeta.radius).toBeLessThanOrEqual(130);
  });
});
