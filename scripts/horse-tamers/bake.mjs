#!/usr/bin/env node
/**
 * Cast a finished group: polygonise it finely and write one dense mesh, the source of `scripts/pack-statue.mjs`.
 *
 *   node scripts/horse-tamers/bake.mjs <group> --out=<file>.vws [--cell=0.006] [--scale=1] [--threads=3] [--lens=x,y,z,radius,power]
 *   node scripts/pack-statue.mjs src/cities/spb/landmarks/<folder>/sculpts/<group>.sculpt.json --source=<file>.vws
 *
 * A group may name a part to be cast finer than the rest (`export const LENS = { c, r, m }`, lib/lens.js: the head of the man).
 * The group stands without its slab (the model builds that, with keen edges and the inscription): y = 0 is the top of the slab.
 * `--scale` brings the size the group was modelled in to the size of the city (see the head of groups/*.js).
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { startPool } from './lib/pool.js';
import { lens, unbend } from './lib/lens.js';
import { encodeSculpt } from '../../src/world/landmark/sculptFormat.js';

const args = {}, names = [];
for (const a of process.argv.slice(2)) { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); if (m) args[m[1]] = m[2] ?? true; else names.push(a); }
if (!names.length || typeof args.out !== 'string') { console.error('usage: node scripts/horse-tamers/bake.mjs <group> --out=<file>.vws [--cell=0.006] [--scale=1]'); process.exit(2); }
const url = new URL(`./groups/${names[0]}.js`, import.meta.url).href, params = { base: false }, scale = Number(args.scale || 1), t0 = Date.now(), mod = await import(url);
if (args.lens) { const [x, y, z, r, m] = args.lens.split(',').map(Number); params.lens = { c: [x, y, z], r, m }; } else if (mod.LENS) params.lens = mod.LENS;
const built = await mod.build(params), field = params.lens ? lens(built, params.lens) : built;
const pool = await startPool(url, 'build', params, Number(args.threads || 3));
const mesh = await pool.polygonise({ bounds: field.b.map((v, i) => v + (i < 3 ? -0.03 : 0.03)), cell: Number(args.cell || 0.006), field });
await pool.close();
if (params.lens) unbend(mesh.pos, mesh.nrm, params.lens);
// loose crumbs (a strand thinner than a cell breaks into beads) go: only pieces of some size stay
const n = mesh.pos.length / 3, root = Int32Array.from({ length: n }, (_, i) => i);
const find = (i) => { while (root[i] !== i) { root[i] = root[root[i]]; i = root[i]; } return i; };
for (let i = 0; i < mesh.idx.length; i += 3) { const a = find(mesh.idx[i]); root[find(mesh.idx[i + 1])] = a; root[find(mesh.idx[i + 2])] = a; }
const size = new Uint32Array(n);
for (let i = 0; i < n; i++) size[find(i)]++;
const map = new Int32Array(n).fill(-1), pos = [], nrm = [], idx = [];
let crumbs = 0;
for (let i = 0; i < mesh.idx.length; i += 3) {
  if (size[find(mesh.idx[i])] < 400) { crumbs++; continue; }
  for (let k = 0; k < 3; k++) {
    const v = mesh.idx[i + k];
    if (map[v] < 0) { map[v] = pos.length / 3; for (let c = 0; c < 3; c++) { pos.push(mesh.pos[v * 3 + c] * scale); nrm.push(mesh.nrm[v * 3 + c]); } }
    idx.push(map[v]);
  }
}
const bytes = gzipSync(encodeSculpt({ pos, nrm, cav: new Float32Array(pos.length / 3), idx }), { level: 6 });
writeFileSync(resolve(args.out), bytes);
let lo = Infinity, hi = -Infinity;
for (let i = 1; i < pos.length; i += 3) { lo = Math.min(lo, pos[i]); hi = Math.max(hi, pos[i]); }
console.log(`${names[0]}: ${pos.length / 3} vertices, ${idx.length / 3} triangles (${crumbs} in crumbs dropped), y ${lo.toFixed(3)}..${hi.toFixed(3)} m, ${(bytes.length / 1e6).toFixed(1)} MB, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
