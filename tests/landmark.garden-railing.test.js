/**
 * The railing of the Mikhailovsky Garden behind the Savior on Blood (src/cities/spb/landmarks/savior-on-blood/fence.js):
 * two landmarks of their own with the levels of a railing. They stand on the mapped fence and take that fence away,
 * their spheres lie on the railing (not on the church), and far away nothing of them is drawn.
 */
import { describe, it, expect } from 'vitest';
import { buildLandmark } from '../src/world/landmark/build.js';
import { frameOf } from '../src/world/landmark/frame.js';
import { setReplaced, stripTile } from '../src/world/landmark/replace.js';
import { meta as church } from '../src/cities/spb/landmarks/savior-on-blood.js';
import { meta as south } from '../src/cities/spb/landmarks/mikhailovsky-garden-railing.js';
import { meta as north } from '../src/cities/spb/landmarks/mikhailovsky-garden-railing-north.js';
import { FENCE } from '../src/cities/spb/landmarks/savior-on-blood/fence.js';

const CONST = { origin: { lat: 59.93903, lon: 30.31577 }, curbHeight: 0.15, waterLevel: -2.6 };
const planarOf = (meta) => {
  const f = frameOf(meta, CONST);
  return ([x, z]) => [f.e + x * f.cos + z * f.sin, f.n - (-x * f.sin + z * f.cos)];
};

/** Bounds of a built level in the model's own metres. */
function bounds(r) {
  const p = r.main.attributes.position;
  const b = { r: 0, y1: -Infinity };
  for (let i = 0; i < p.length; i += 3) {
    b.r = Math.max(b.r, Math.hypot(p[i], p[i + 2]));
    b.y1 = Math.max(b.y1, p[i + 1]);
  }
  return b;
}

describe('the railing of the Mikhailovsky Garden', () => {
  it('is two halves on the mapped fence, each inside its own sphere', async () => {
    expect(FENCE.length).toBe(19);
    const onChurch = planarOf(church);
    const mapped = FENCE.map(onChurch);
    let tris = { near: 0, mid: 0, far: 0 }, walls = 0;
    for (const meta of [south, north]) {
      const P = planarOf(meta);
      expect(meta.replaces).toEqual([]);
      expect(meta.radius).toBeLessThan(40); // a sphere on the railing, not round the church
      expect(meta.nearTo).toBeGreaterThan(meta.radius + 45); // fine from every panel within 45 m (1080 lines)
      expect(meta.midTo).toBeGreaterThan(meta.nearTo);
      expect(meta.farTo).toBeGreaterThan(meta.midTo);
      expect(meta.farTo).toBeLessThan(540); // nothing of it is drawn from the Kazansky bridge (560 m)
      // its zones are points of the mapped fence, a metre round each
      const zones = meta.clear.filter((z) => Array.isArray(z.barriers));
      for (const z of zones) {
        const [e, n] = P([z.x, z.z]);
        expect(Math.min(...mapped.map((m) => Math.hypot(m[0] - e, m[1] - n)))).toBeLessThan(0.02);
        expect(z.r).toBe(1);
      }
      for (const z of meta.clear) expect(z.props === true).toBe(false);
      const out = {};
      for (const lod of ['near', 'mid', 'far']) {
        out[lod] = await buildLandmark({ city: 'spb', id: meta.id, lod, constants: CONST, collision: lod === 'near' });
        const b = bounds(out[lod]);
        expect(b.r).toBeLessThan(meta.radius);
        expect(b.y1).toBeLessThanOrEqual(meta.height);
        expect(b.y1).toBeGreaterThan(3.5);
        tris[lod] += out[lod].tris;
      }
      walls += out.near.collision.segs.length / 6;
    }
    expect(south.clear.filter((z) => Array.isArray(z.barriers)).length + north.clear.filter((z) => Array.isArray(z.barriers)).length).toBe(FENCE.length);
    // walls for the player on both sides of every span (6 numbers a wall)
    expect(walls).toBeGreaterThan(2 * 30);
    // levels that fit a railing: every scroll near, the big scrolls at mid distance, plinth and posts far away
    expect(tris.near).toBeGreaterThan(20000);
    expect(tris.near).toBeLessThan(60000);
    expect(tris.mid).toBeLessThan(6500);
    expect(tris.far).toBeLessThan(1500);
  }, 120000);

  it('takes the mapped fence away point by point; a fence that only passes near, and other barriers, stay', () => {
    const zones = [];
    for (const meta of [south, north]) {
      const P = planarOf(meta);
      for (const z of meta.clear) {
        const [e, n] = P([z.x, z.z]);
        zones.push({ e, n, r: z.r, props: z.props, barriers: z.barriers });
      }
    }
    setReplaced({ replaced: [], tileSize: 250, zones });
    // tile 3_0 begins at e = 750 m, n = 0; its points are centimetres from there
    const onChurch = planarOf(church);
    const cm = (p) => [Math.round((p[0] - 750) * 100), Math.round(p[1] * 100)];
    const line = FENCE.slice(4, 9).map((p) => cm(onChurch(p)));
    for (const p of line) expect(p[0] >= 0 && p[0] < 25000 && p[1] >= 0 && p[1] < 25000).toBe(true);
    const tile = {
      barriers: [
        { k: 'fence', h: 1.6, pl: line },
        { k: 'retaining_wall', h: 1, pl: line },
        { k: 'fence', h: 1.6, pl: line.concat([[line[4][0] + 800, line[4][1]]]) },
      ],
      props: [{ k: 'bench', x: line[0][0], y: line[0][1] }],
    };
    stripTile(tile, '3_0');
    expect(tile.barriers.map((b) => b.k + b.pl.length)).toEqual(['retaining_wall5', 'fence6']);
    expect(tile.props.length).toBe(1);
    setReplaced({ replaced: [], zones: [] });
  });
});
