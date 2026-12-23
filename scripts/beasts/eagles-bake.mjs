#!/usr/bin/env node
/**
 * Bake the bronze eagles of the monuments (eagles.js) and the bronzes of Trinity Bridge (trinity.js): cast by scripts/chariots/cast.mjs, thinned by scripts/pack-statue.mjs into
 * src/cities/spb/landmarks/eagles/.
 *
 *   node scripts/beasts/eagles-bake.mjs [singer-eagle column-eagle trinity-eagle rumyantsev-eagle trinity-prow trinity-arms] [--cell=<m>] [--work=<dir>]
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { openSculpt } from '../../src/world/landmark/sculptFormat.js';
import { EAGLES } from './eagles.js';
import { BRONZES } from './trinity.js';

const LEVELS = {
  'singer-eagle': { cell: 0.0102, near: 46000, lite: 18000, mid: 2600, far: 300 },
  'column-eagle': { cell: 0.0048, near: 11000, lite: 6000, mid: 800, far: 120 },
  'trinity-eagle': { cell: 0.0048, near: 34000, lite: 14000, mid: 1600, far: 200 },
  'rumyantsev-eagle': { cell: 0.0044, near: 24000, lite: 10000, mid: 1200, far: 160 },
  // eight prows to the pair of obelisks
  'trinity-prow': { cell: 0.0055, near: 11000, lite: 5000, mid: 600, far: 60, mod: 'trinity' },
  'trinity-arms': { cell: 0.006, near: 9000, lite: 5000, mid: 500, far: 60, mod: 'trinity' },
};
const ALL = { ...EAGLES, ...BRONZES };
const args = {}, names = [];
for (const a of process.argv.slice(2)) { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); if (m) args[m[1]] = m[2] ?? true; else names.push(a); }
const OUT = 'src/cities/spb/landmarks/eagles', WORK = resolve(String(args.work || '.shots/eagles')), r3 = (v) => Math.round(v * 1000) / 1000;
const run = (...a) => { const r = spawnSync(process.execPath, a, { stdio: 'inherit' }); if (r.status) process.exit(r.status); };
mkdirSync(WORK, { recursive: true }); mkdirSync(OUT, { recursive: true });
for (const name of names.length ? names : Object.keys(ALL)) {
  const L = LEVELS[name], h = ALL[name].high, dense = `${WORK}/${name}.dense.vws`;
  run('scripts/chariots/cast.mjs', `../../beasts/${L.mod || 'eagles'}`, `--part=${name}`, `--out=${dense}`, `--cell=${args.cell || L.cell}`);
  const b = (await openSculpt(readFileSync(dense))).bounds;
  const recipe = {
    name, title: ALL[name].title, source: `scripts/beasts/${L.mod || 'eagles'}.js (node scripts/beasts/eagles-bake.mjs ${name})`,
    height: r3(b[4]), floor: 3,
    regions: L.mod ? [] : [{ name: 'head', box: [-0.26 * h, 0.72 * h, -0.12 * h, 0.26 * h, 1.02 * h, 0.26 * h].map(r3), tris: { near: Math.round(L.near * 0.16), lite: Math.round(L.lite * 0.14), mid: 0, far: 0 } }],
    levels: { near: L.near, lite: L.lite, mid: L.mid, far: L.far },
  };
  writeFileSync(`${OUT}/${name}.sculpt.json`, `${JSON.stringify(recipe, null, 2)}\n`);
  run('scripts/pack-statue.mjs', `${OUT}/${name}.sculpt.json`, `--source=${dense}`, `--cache=${WORK}/${name}.rays`);
}
