#!/usr/bin/env node
/**
 * The figures and ornaments of the Catherine monument, from clay to the city: a fine cast, the recipe, the levels.
 *
 *   node scripts/monuments/catherine/bake.mjs [part ...] [--work=.cache/monuments] [--cast] [--pack] [--threads=3] [--cell=0.005]
 *
 * Without parts all of them; without --cast or --pack both. The dense casts and the rays stay in `--work` (not committed), so
 * levels can be tuned with --pack alone. The levels go to `src/cities/spb/landmarks/catherine-monument/sculpts/`.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { marks } from '../../chariots/lib/keep.js';
import { decodeSculpt } from '../../../src/world/landmark/sculptFormat.js';
import { build, scaleOf } from '../catherine.js';

const man = { near: 17600, lite: 7400, mid: 720, far: 92 }, T = 'Памятник Екатерине II', by = '(М. Микешин, М. Чижов, А. Опекушин, 1873)';
/** part: [title, triangles, share of the head, share of a hand] */
const PARTS = {
  catherine: [`${T}: императрица ${by}`, { near: 32500, lite: 13000, mid: 1500, far: 230 }, [0.2, 0.2, 0.13, 34], 0.03],
  rumyantsev: [`${T}: П. А. Румянцев-Задунайский`, man], potemkin: [`${T}: Г. А. Потёмкин-Таврический`, man], suvorov: [`${T}: А. В. Суворов`, man], bezborodko: [`${T}: А. А. Безбородко`, man], betskoy: [`${T}: И. И. Бецкой`, man],
  chichagov: [`${T}: В. Я. Чичагов`, man], orlov: [`${T}: А. Г. Орлов-Чесменский`, { ...man, near: 18400 }], derzhavin: [`${T}: Г. Р. Державин`, man], dashkova: [`${T}: Е. Р. Дашкова`, { ...man, near: 18400 }],
  bracket: [`${T}: кронштейн с аканфом, лента и капитель`, { near: 7000, lite: 3200, mid: 340, far: 48 }, null], swag: [`${T}: гирлянда между капителями`, { near: 3000, lite: 1500, mid: 180, far: 24 }, null], cartouche: [`${T}: картуш с вензелем и корона`, { near: 9000, lite: 4000, mid: 480, far: 70 }, null],
};
const args = {}, names = []; for (const a of process.argv.slice(2)) { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); if (m) args[m[1]] = m[2] ?? true; else names.push(a); }
const ROOT = resolve(import.meta.dirname, '../../..'), WORK = resolve(ROOT, String(args.work || '.cache/monuments')), OUT = resolve(ROOT, 'src/cities/spb/landmarks/catherine-monument/sculpts'), all = !args.cast && !args.pack;
mkdirSync(WORK, { recursive: true }); mkdirSync(OUT, { recursive: true });
const run = (...a) => { const r = spawnSync(process.execPath, a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 }); console.log((r.stdout + r.stderr).split('\n').filter((l) => l.trim() && !/of its reach away/.test(l)).slice(-12).join('\n')); return r.status === 0; }, r3 = (v) => Math.round(v * 1000) / 1000;
for (const part of names.length ? names : Object.keys(PARTS)) {
  const [title, levels, head = [0.27, 0.27, 0.17, 18], hand = 0.04] = PARTS[part], dense = `${WORK}/catherine-${part}.vws`, t0 = Date.now(), S = scaleOf(part); console.log(`== ${part}`);
  if (all || args.cast) if (!run('scripts/monuments/catherine/cast.mjs', part, `--out=${dense}`, `--cell=${args.cell || (part === 'catherine' ? 0.0046 : 0.005)}`, `--threads=${args.threads || 3}`)) { console.log('   the cast failed'); continue; }
  if (!(all || args.pack)) continue;
  marks.length = 0; build({ part }); const seen = marks.slice(), b = decodeSculpt(new Uint8Array(gunzipSync(readFileSync(dense)))).bounds, regions = [];
  if (head) for (const q of seen) {
    const c = q.c.map((v) => v * S), r = q.r * S, box = [...c.map((v) => v - r), ...c.map((v) => v + r)].map(r3), h = q.name.startsWith('hand'), n = (i) => Math.round([levels.near, levels.lite, levels.mid][i] * (h ? hand : head[i]));
    if (regions.some((o) => [0, 1, 2].every((i) => o.box[i] < box[i + 3] && o.box[i + 3] > box[i]))) continue;
    regions.push({ name: q.name, box, tris: h ? { near: n(0), lite: n(1) } : { near: n(0), lite: n(1), mid: n(2), far: head[3] } });
  }
  writeFileSync(`${OUT}/${part}.sculpt.json`, `${JSON.stringify({ name: part, title, source: `scripts/monuments/catherine.js, part ${part} (node scripts/monuments/catherine/bake.mjs ${part})`, height: r3(b[4]), floor: 0, crisp: 0.06, folds: 1, regions, levels }, null, 2)}\n`);
  run('scripts/pack-statue.mjs', `${OUT}/${part}.sculpt.json`, `--source=${dense}`, `--cache=${WORK}/catherine-${part}.rays`); console.log(`   ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
