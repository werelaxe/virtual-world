#!/usr/bin/env node
/**
 * Bake the two Shi-Tsza (`shi-tsza.js`): the field is cast by scripts/chariots/cast.mjs and thinned by scripts/pack-statue.mjs
 * into src/cities/spb/landmarks/beasts/.
 *
 *   node scripts/beasts/shi-tsza-bake.mjs [male female] [--cell=0.0055] [--work=<dir>]
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { openSculpt } from '../../src/world/landmark/sculptFormat.js';

const args = {}, names = [];
for (const a of process.argv.slice(2)) { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); if (m) args[m[1]] = m[2] ?? true; else names.push(a); }
const OUT = 'src/cities/spb/landmarks/beasts', WORK = resolve(String(args.work || '.shots/shi-tsza')), r3 = (v) => Math.round(v * 1000) / 1000;
const run = (...a) => { const r = spawnSync(process.execPath, a, { stdio: 'inherit' }); if (r.status) process.exit(r.status); };
mkdirSync(WORK, { recursive: true });
for (const part of names.length ? names : ['male', 'female']) {
  const name = `shi-tsza-${part}`, dense = `${WORK}/${name}.dense.vws`;
  run('scripts/chariots/cast.mjs', '../../beasts/shi-tsza', `--part=${part}`, `--out=${dense}`, `--cell=${args.cell || 0.0055}`);
  const b = (await openSculpt(readFileSync(dense))).bounds;
  const recipe = {
    name, title: part === 'male' ? 'Ши-цза с шаром' : 'Ши-цза с детёнышем', source: `scripts/beasts/shi-tsza.js (node scripts/beasts/shi-tsza-bake.mjs ${part})`,
    // (the tail hangs over the edge of the slab: the mesh begins under y = 0)
    height: r3(b[4]), floor: 0.4,
    regions: [{ name: 'head', box: [-0.36, 0.86, -0.2, 0.36, 1.7, 0.8], tris: { near: 21000, lite: 8000, mid: 1100, far: 0 } }],
    levels: { near: 48000, lite: 18000, mid: 2600, far: 300 },
  };
  writeFileSync(`${OUT}/${name}.sculpt.json`, `${JSON.stringify(recipe, null, 2)}\n`);
  run('scripts/pack-statue.mjs', `${OUT}/${name}.sculpt.json`, `--source=${dense}`, `--cache=${WORK}/${name}.rays`);
}
