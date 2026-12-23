#!/usr/bin/env node
/**
 * Bake the lions of clay fields (medici.js, bridge.js): each is cast by scripts/chariots/cast.mjs, thinned by scripts/pack-statue.mjs into
 * src/cities/spb/landmarks/beasts/, and its key points (the mouth for the chain ...) go into keys.js there.
 *
 *   node scripts/beasts/lions/bake.mjs [mikhailovsky-east mikhailovsky-west palace-pier-lion lion-bridge] [--cell=<m>] [--work=<dir>] [--keys]
 *
 * `--keys` only writes the key points.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { openSculpt } from '../../../src/world/landmark/sculptFormat.js';

const LIONS = {
  'mikhailovsky-east': { mod: 'medici', title: 'Лев Михайловского дворца, восточный', cell: 0.0052, floor: 0.45, near: 56000, head: 30000 },
  'mikhailovsky-west': { mod: 'medici', title: 'Лев Михайловского дворца, западный', cell: 0.0052, floor: 0.45, near: 56000, head: 30000 },
  'palace-pier-lion': { mod: 'medici', title: 'Лев Дворцовой пристани', cell: 0.007, floor: 1.3, near: 56000, head: 30000 },
  'lion-bridge': { mod: 'bridge', title: 'Лев Львиного моста', cell: 0.0072, floor: 0.9, near: 58000, head: 36000 },
};
const args = {}, names = [];
for (const a of process.argv.slice(2)) { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); if (m) args[m[1]] = m[2] ?? true; else names.push(a); }
const OUT = 'src/cities/spb/landmarks/beasts', WORK = resolve(String(args.work || '.shots/lions')), r3 = (v) => Math.round(v * 1000) / 1000;
const run = (...a) => { const r = spawnSync(process.execPath, a, { stdio: 'inherit' }); if (r.status) process.exit(r.status); };
mkdirSync(WORK, { recursive: true });
for (const name of names.length ? names : Object.keys(LIONS)) {
  const L = LIONS[name], K = (await import(`./${L.mod}.js`)).build({ part: name }).keys;
  if (!args.keys) {
    const dense = `${WORK}/${name}.dense.vws`;
    run('scripts/chariots/cast.mjs', `../../beasts/lions/${L.mod}`, `--part=${name}`, `--out=${dense}`, `--cell=${args.cell || L.cell}`);
    const b = (await openSculpt(readFileSync(dense))).bounds, u = K.u, m = K.brow;
    const recipe = {
      name, title: L.title, source: `scripts/beasts/lions/${L.mod}.js (node scripts/beasts/lions/bake.mjs ${name})`,
      height: r3(b[4]), floor: L.floor,
      regions: [{ name: 'head', box: [m[0] - 0.34 * u, K.chin[1] - 0.06 * u, m[2] - 0.5 * u, m[0] + 0.34 * u, b[4] + 0.05, K.nose[2] + 0.1].map(r3), tris: { near: L.head, lite: 9000, mid: 0, far: 0 } }],
      levels: { near: L.near, lite: 20000, mid: 1000, far: 300 },
    };
    writeFileSync(`${OUT}/${name}.sculpt.json`, `${JSON.stringify(recipe, null, 2)}\n`);
    run('scripts/pack-statue.mjs', `${OUT}/${name}.sculpt.json`, `--source=${dense}`, `--cache=${WORK}/${name}.rays`);
  }
  // (one line a beast, in the form pack-beasts.mjs writes)
  const at = `${OUT}/keys.js`, line = `  '${name}': ${JSON.stringify(K).replace(/"([a-zA-Z]+)":/g, ' $1: ').replace(/,/g, ', ').replace(/ {2,}/g, ' ').replace(/}$/, ' }')},`;
  const text = readFileSync(at, 'utf8'), re = new RegExp(`^  '${name}': .*$`, 'm');
  if (!re.test(text)) throw new Error(`${name} has no line in keys.js`);
  writeFileSync(at, text.replace(re, () => line));
}
