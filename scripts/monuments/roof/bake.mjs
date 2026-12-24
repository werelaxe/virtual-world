#!/usr/bin/env node
/**
 * The sculpture on the roofs, from clay to the city: a cast, the recipe, the levels.
 *
 *   node scripts/monuments/roof/bake.mjs [name ...] [--work=.cache/roof] [--cast] [--pack] [--threads=3] [--cell=0.02]
 *   node scripts/chariots/cast.mjs ../../monuments/roof/<work> --part=<part> --png=<file> [...]      look at one while it is made
 *
 * Without names all of them; without --cast or --pack both. A name that ends in `-` stands for all that begin so. The dense casts and the
 * rays stay in `--work` (not committed). The levels go to `src/cities/spb/landmarks/<work>/sculpts/`.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { marks } from '../../chariots/lib/keep.js';
import { decodeSculpt } from '../../../src/world/landmark/sculptFormat.js';
import { PARTS } from './parts.mjs';

const args = {}, names = []; for (const a of process.argv.slice(2)) { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); if (m) args[m[1]] = m[2] ?? true; else names.push(a); }
const ROOT = resolve(import.meta.dirname, '../../..'), WORK = resolve(ROOT, String(args.work || '.cache/roof')), all = !args.cast && !args.pack, r3 = (v) => Math.round(v * 1000) / 1000;
mkdirSync(WORK, { recursive: true });
const run = (...a) => { const r = spawnSync(process.execPath, a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 }); console.log((r.stdout + r.stderr).split('\n').filter((l) => l.trim() && !/of its reach away/.test(l)).slice(-9).join('\n')); return r.status === 0; };
const list = names.length ? Object.keys(PARTS).filter((n) => names.some((q) => (q.endsWith('-') ? n.startsWith(q) : n === q))) : Object.keys(PARTS);
for (const name of list) {
  const { work, group, part, title, levels, head, cell = 0.024, out = work, crisp, regions: extra = [], smooth } = PARTS[name], dense = `${WORK}/${name}.vws`, t0 = Date.now(), OUT = resolve(ROOT, `src/cities/spb/landmarks/${out}/sculpts`);
  mkdirSync(OUT, { recursive: true }); console.log(`== ${name}`);
  if (all || args.cast) if (!run('scripts/chariots/cast.mjs', `../../monuments/roof/${group}`, `--part=${part}`, `--out=${dense}`, `--cell=${args.cell || cell}`, `--threads=${args.threads || 3}`)) { console.log('   the cast failed'); continue; }
  if (!(all || args.pack)) continue;
  marks.length = 0; const mod = await import(new URL(`./${group}.js`, import.meta.url).href); await mod.build({ part });
  const b = decodeSculpt(new Uint8Array(gunzipSync(readFileSync(dense)))).bounds, regions = [...extra];
  // the heads keep their share of the triangles: a figure without a head on its shoulders is no figure, however few pixels it has
  if (head) for (const q of marks.slice()) {
    if (q.name !== 'head') continue;
    // two heads close together: the box of the later one shrinks until they part (the packer wants boxes that do not overlap)
    const c = q.c, box = [1, 0.85, 0.7, 0.55, 0.42].map((k) => [...c.map((v) => v - k * q.r), ...c.map((v) => v + k * q.r)].map(r3)).find((x) => !regions.some((o) => [0, 1, 2].every((i) => o.box[i] < x[i + 3] && o.box[i + 3] > x[i])));
    if (!box) continue;
    regions.push({ name: `head${regions.length || ''}`, box, tris: { near: Math.round(levels.near * head), lite: Math.round(levels.lite * head), mid: Math.round(levels.mid * head * 0.9), far: Math.max(4, Math.round(levels.far * head)) } });
  }
  const recipe = { name, title, source: `scripts/monuments/roof/${group}.js, part ${part} (node scripts/monuments/roof/bake.mjs ${name})`, height: r3(b[4]), floor: 0, bounce: 0.4, ...(crisp ? { crisp } : {}), ...(smooth ? { smooth } : {}), regions, levels };
  writeFileSync(`${OUT}/${name}.sculpt.json`, `${JSON.stringify(recipe, null, 2)}\n`);
  run('scripts/pack-statue.mjs', `${OUT}/${name}.sculpt.json`, `--source=${dense}`, `--cache=${WORK}/${name}.rays`); console.log(`   ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
