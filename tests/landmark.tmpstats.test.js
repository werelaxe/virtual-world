import { it } from 'vitest';
import { buildLandmark } from '../src/world/landmark/build.js';
const CONST = { origin: { lat: 59.93903, lon: 30.31577 }, curbHeight: 0.15, waterLevel: -2.6 };
it('stats', async () => {
  for (const id of ['alexander-column', 'kit-demo'])
  for (const lod of ['near', 'mid', 'far']) {
    try {
    const r = await buildLandmark({ city: 'spb', id, lod, constants: CONST, collision: true });
    process.stdout.write(['STAT', id, lod, 'tris', r.tris, 'verts', r.main.count, 'ms', r.ms.toFixed(1), 'text', r.text ? r.text.triangles : 0, 'items', r.items.length, 'bounds', r.bounds.map((v) => v.toFixed(2)).join(','), 'colsegs', r.collision.segs.length / 6, 'coltris', r.collision.tris.length / 9].join(' ') + '\n');
    } catch (e) { process.stdout.write('STAT ERR ' + id + ' ' + lod + ' ' + e.stack + '\n'); }
  }
});
