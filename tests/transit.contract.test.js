// What other systems call on `ctx.world.transit` must exist on it. The unit tests of the traffic use a stand-in for the
// buses and trams, so a method missing on the real object shows only in the city: there it switches all transit off.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../src/', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const sources = (dir) => readdirSync(new URL(dir, root), { recursive: true })
  .map((f) => `${dir}${f}`)
  .filter((f) => f.endsWith('.js') && !f.startsWith('sim/transit'));

describe('the public transit object', () => {
  const own = read('sim/transit.js');
  const at = own.indexOf('const api = {');
  const body = own.slice(at, own.indexOf('ctx.world.transit = api'));
  const has = (name) => new RegExp(`^      (?:get |async )?${name}(?:\\(|,|:)`, 'm').test(body);

  it('has everything the other systems use', () => {
    expect(at).toBeGreaterThan(0);
    const used = new Map();
    for (const f of [...sources('sim/'), ...sources('ui/'), ...sources('player/'), ...sources('audio/'), ...sources('world/'), ...sources('render/')]) {
      const text = read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      // the object itself, or `T` where a file names it so
      const alias = /\b(?:const|let) T = [\w.?]*\btransit\b/.test(text) ? '|T' : '';
      for (const m of text.matchAll(new RegExp(`\\b(?:(?:world|this|sim)\\??\\.transit${alias})\\??\\.([A-Za-z]\\w*)`, 'g'))) used.set(m[1], f);
    }
    expect([...used.keys()]).toContain('bodyAt');
    expect([...used].filter(([name]) => !has(name)).map(([name, f]) => `${name} (${f})`)).toEqual([]);
  });
});
