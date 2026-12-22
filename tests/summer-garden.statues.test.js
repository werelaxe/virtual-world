// The Summer Garden statues: the split into group models, the dossier coverage, variety and the winter cases.
import { describe, it, expect } from 'vitest';
import { GROUPS, STATUES, statueModel, winterOf } from '../src/cities/spb/landmarks/summer-garden/statuary.js';
import { SPECS } from '../src/cities/spb/landmarks/summer-garden/specs.js';
import { STATUE_INFO } from '../src/cities/spb/landmarks/summer-garden/statues.js';
import { meta as fenceMeta } from '../src/cities/spb/landmarks/summer-garden.js';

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
      expect(meta.seasons).toEqual([112, 297]);
      // the case dates are where winterOf changes
      expect(winterOf({ dayOfYear: meta.seasons[0] - 1 })).toBe(true);
      expect(winterOf({ dayOfYear: meta.seasons[0] })).toBe(false);
      expect(winterOf({ dayOfYear: meta.seasons[1] - 1 })).toBe(false);
      expect(winterOf({ dayOfYear: meta.seasons[1] })).toBe(true);
      for (const a of meta.anchors) {
        expect(a.kind).toBe('statue');
        expect(a.w).toBeGreaterThanOrEqual(0.66);
        expect(a.w).toBeLessThanOrEqual(1.5);
        // any direction: each statue looks at its own alley (tests/landmark.garden-fit.test.js checks them)
        expect(Number.isFinite(a.yaw) && a.yaw >= -180 && a.yaw <= 180).toBe(true);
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
