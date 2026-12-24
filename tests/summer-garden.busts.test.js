// The sculpted busts of the Summer Garden: each a model of its own, within the budget of a bust, on the socle of its photograph with the name cut into it, the face dense, no two alike.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openSculpt } from '../src/world/landmark/sculptFormat.js';
import { buildLandmark } from '../src/world/landmark/build.js';
import { GROUPS } from '../src/cities/spb/landmarks/summer-garden/statuary.js';
import { SPECS } from '../src/cities/spb/landmarks/summer-garden/specs.js';
import { STATUE_INFO } from '../src/cities/spb/landmarks/summer-garden/statues.js';

const DIR = fileURLToPath(new URL('../src/cities/spb/landmarks/summer-garden/sculpts/', import.meta.url));
/** Every bust that specs.js gives a `sculpt`: name, place in specs.js, number of the museum, model, the lettering of the real socle. Nothing is listed by hand, so nobody who adds a bust has to touch this file. */
const BUSTS = await Promise.all(Object.entries(SPECS).flatMap(([i, s]) => (s.k === 'b' && s.sculpt ? [[s.sculpt, Number(i), s]] : [])).map(async ([name, i, s]) => [name, i, STATUE_INFO[i].ls, await import(`../src/cities/spb/landmarks/summer-garden-statues-${name}.js`), (s.socle && s.socle.text) || null]));
const read = async (name, level) => openSculpt(new Uint8Array(readFileSync(`${DIR}${name}.${level}.vws`)));

describe('the sculpted busts of the Summer Garden', { timeout: 40000 }, () => {
  it('has the busts that are done, each once', () => {
    expect(new Set(BUSTS.map((b) => b[0])).size).toBe(BUSTS.length);
    for (const name of ['trajan', 'camilla', 'suffering', 'laurel']) expect(BUSTS.map((b) => b[0])).toContain(name);
  });

  for (const [name, index, ls, model, text] of BUSTS) {
    it(`${name}: a model of its own at its place, within the budget of a bust, with a face that keeps its triangles`, async () => {
      expect(ls).toBeGreaterThan(0);
      expect(SPECS[index]).toMatchObject({ k: 'b', sculpt: name });
      expect(GROUPS.filter((g) => g.ids.includes(index)).map((g) => g.key)).toEqual([name]);
      expect(model.meta.id).toBe(`summer-garden-statues-${name}`);
      expect(model.meta.nearTo).toBeLessThan(11); expect(model.meta.midTo).toBeLessThan(45); expect(model.meta.nearTo).toBeLessThan(model.meta.midTo);
      const recipe = JSON.parse(readFileSync(`${DIR}${name}.sculpt.json`, 'utf8'));
      expect(recipe.title).toContain(`ЛС-${ls}`);
      expect(recipe.source).toContain(`scripts/garden-statues/statues/${name}.js`);
      expect(existsSync(fileURLToPath(new URL(`../scripts/garden-statues/statues/${name}.js`, import.meta.url)))).toBe(true);
      // as tall as the museum measured it, the socle not counted
      expect(Math.abs(recipe.height - STATUE_INFO[index].h)).toBeLessThan(0.03);
      const face = recipe.regions.filter((r) => /eye|lips|brow|nose|mouth|chin|cheeks/.test(r.name)).map((r) => r.box), within = (c) => face.some((b) => c.every((v, q) => v >= b[q] && v <= b[q + 3]));
      let bytes = 0;
      for (const [level, most, least] of [['near', 32000, 8000], ['lite', 14000, 3600], ['mid', 4500, 600]]) {
        const s = await read(name, level); bytes += statSync(`${DIR}${name}.${level}.vws`).size;
        expect(s.triangles, level).toBeLessThanOrEqual(most);
        expect(s.bounds[4]).toBeCloseTo(recipe.height, 1); // the round foot of the breast is let into its block, pressed flat there (bust.mjs, `foot`)
        expect(s.bounds[1]).toBeGreaterThan(-0.01);
        let n = 0; for (let t = 0; t < s.idx.length; t += 3) if (within([0, 1, 2].map((q) => (s.pos[s.idx[t] * 3 + q] + s.pos[s.idx[t + 1] * 3 + q] + s.pos[s.idx[t + 2] * 3 + q]) / 3))) n++;
        expect(n, `${level} face`).toBeGreaterThan(least);
        expect(s.triangles - n, `${level} breast and hair`).toBeGreaterThan(s.triangles * 0.3);
        for (let i = 0; i < s.nrm.length; i += 3) { const l = Math.hypot(s.nrm[i], s.nrm[i + 1], s.nrm[i + 2]); if (!(l > 0.9 && l < 1.1)) throw new Error(`${level}: normal ${i / 3} is ${l}`); }
      }
      bytes += statSync(`${DIR}${name}.far.js`).size;
      expect(bytes).toBeLessThan(330000);
      const far = (await import(`../src/cities/spb/landmarks/summer-garden/sculpts/${name}.far.js`)).default;
      const rough = await openSculpt(new Uint8Array(Buffer.from(far, 'base64')));
      expect(rough.triangles).toBeGreaterThan(120); expect(rough.triangles).toBeLessThanOrEqual(170); // 29 pixels tall at 20 m; Palace Square draws the far level of every bust of the garden
    });

    it(`${name}: stands on its block${text ? `, ${text} on the socle` : ''}, at every level, with and without its file`, async () => {
      const spec = SPECS[index], heights = [], top = { pillar: 1.6, block: 1 }[spec.ped] + (spec.socle ? spec.socle.h : 0), args = { city: 'spb', id: model.meta.id, module: model, sidecar: null, dayOfYear: 182, collision: true };
      expect(model.meta.height).toBeGreaterThan(top + spec.h);
      for (const [lod, quality, most] of [['near', 1, 33500], ['near', 0.5, 15500], ['mid', 1, 5200], ['far', 1, 220]]) for (const lost of [false, true]) {
        if (lost && lod === 'far') continue;
        const res = await buildLandmark({ ...args, lod, quality, ...(lost ? { read: () => Promise.reject(new TypeError('Failed to fetch')) } : {}) }), pos = res.main.attributes.position; let hi = -9;
        expect(res.missing.length).toBe(lost ? 1 : 0); expect(res.tris, `${lod} ${quality}`).toBeLessThan(most);
        for (let i = 0; i < pos.length; i++) { if (!Number.isFinite(pos[i])) throw new Error('NaN'); if (i % 3 === 1) hi = Math.max(hi, pos[i]); }
        // (the figure of the kit that stands in for a file that did not come is as tall within 5 cm)
        expect(Math.abs(hi - top - spec.h), `${lod} ${lost}`).toBeLessThan(lost ? 0.06 : 0.03); if (!lost) heights.push(hi);
        // it is in the way like the others
        expect(res.collision.segs.length + res.collision.tris.length).toBeGreaterThan(0);
        if (lod === 'near') expect(res.items.map((t) => t.text)).toEqual(text ? [text] : []);
      }
      expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.03);
    });
  }

  it('no two are alike: their outlines differ, face to face', async () => {
    const rows = await Promise.all(BUSTS.map(async ([name]) => { const s = await read(name, 'mid'), out = new Array(24).fill(0); for (let i = 0; i < s.pos.length; i += 3) { const k = Math.min(23, Math.floor(s.pos[i + 1] / s.bounds[4] * 24)); out[k] = Math.max(out[k], Math.abs(s.pos[i])); } return out; }));
    for (let a = 0; a < rows.length; a++) for (let b = a + 1; b < rows.length; b++) expect(rows[a].reduce((s, v, i) => s + Math.abs(v - rows[b][i]), 0) / 24, `${a} ${b}`).toBeGreaterThan(0.008);
  });
});
