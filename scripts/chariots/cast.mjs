#!/usr/bin/env node
/**
 * The chariot groups in clay: look at a part while it is being made, or cast it for scripts/pack-statue.mjs.
 *
 *   node scripts/chariots/cast.mjs <group> --part=<name> --png=<file> [--cell=0.03] [--views=front,left,30/-12] [--size=640] [--zoom=x,y,z,span]
 *   node scripts/chariots/cast.mjs <group> --part=<name> --out=<file>.vws [--cell=0.012]
 *   --threads=3; `--png` and `--out` may be given together; --keep=<file> writes the coarse mesh for other tools
 *
 * A group is a module `groups/<group>.js` with `build({ part })`, which returns a field (lib of scripts/horse-tamers).
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { startPool } from '../horse-tamers/lib/pool.js';
import { renderView } from '../horse-tamers/lib/raster.js';
import { writePNG } from '../horse-tamers/lib/png.js';
import { encodeSculpt } from '../../src/world/landmark/sculptFormat.js';

const args = {}, names = [];
for (const a of process.argv.slice(2)) { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); if (m) args[m[1]] = m[2] ?? true; else names.push(a); }
if (!names.length || !(args.png || args.out)) { console.error('usage: node scripts/chariots/cast.mjs <group> --part=<name> (--png=<file> | --out=<file>.vws)'); process.exit(2); }
const url = new URL(`./groups/${names[0]}.js`, import.meta.url).href, params = { part: args.part }, t0 = Date.now();
const field = await (await import(url)).build(params);
const cell = Number(args.cell || (args.out ? 0.012 : 0.03));
const pool = await startPool(url, 'build', params, Number(args.threads || 3));
const mesh = await pool.polygonise({ bounds: args.box ? args.box.split(',').map(Number) : field.b.map((v, i) => v + (i < 3 ? -0.05 : 0.05)), cell, safety: Number(args.safety || 1.9), field, aoRadii: args.png ? [0.02, 0.06, 0.16] : null });
await pool.close();
const nv = mesh.pos.length / 3;
console.log(`${names[0]}/${args.part}: ${nv} vertices, ${mesh.idx.length / 3} triangles, bounds ${field.b.map((v) => v.toFixed(2))}, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
if (args.png) {
  const col = new Uint8Array(nv * 3), tone = String(args.tone || '1,0.98,0.92').split(',').map(Number);
  for (let i = 0; i < nv; i++) { const v = 34 + 86 * (0.3 * mesh.ao[i * 3] + 0.35 * mesh.ao[i * 3 + 1] + 0.35 * mesh.ao[i * 3 + 2]); for (let k = 0; k < 3; k++) col[i * 3 + k] = v * tone[k]; }
  mesh.col = col;
  const b = field.b, H = Number(args.size || 640), list = [];
  for (const v of String(args.views || 'front,left').split(',')) {
    const [y, p] = v.split('/'), yaw = { left: 90, right: -90, front: 0, back: 180, fl: 40, fr: -40, bl: 140, br: -140 }[y] ?? Number(y), z = args.zoom ? args.zoom.split(',').map(Number) : null;
    const span = z ? z[3] : Math.max(b[4] - b[1], b[5] - b[2], b[3] - b[0]) * 1.06;
    list.push(renderView(mesh, { width: H, height: H, yaw, pitch: Number(p ?? args.pitch ?? -6), dist: Number(args.dist || 30), span, target: z ? z.slice(0, 3) : [0, 1, 2].map((i) => (b[i] + b[i + 3]) / 2), ss: 2, spec: 1, bg0: [0.45, 0.55, 0.7], bg1: [0.75, 0.8, 0.85], sky: 0.5, fill: 0.3, key: 1.6, light: [-0.5, 0.8, 0.5] }));
  }
  const W = list.length * (H + 4) - 4, sheet = new Uint8Array(W * H * 3);
  list.forEach((img, n) => { for (let y = 0; y < H; y++) sheet.set(img.subarray(y * H * 3, (y + 1) * H * 3), (y * W + n * (H + 4)) * 3); });
  writePNG(resolve(String(args.png)), W, H, sheet);
}
if (args.out) {
  // loose crumbs (a strand thinner than a cell breaks into beads) go: only pieces of some size stay
  const root = Int32Array.from({ length: nv }, (_, i) => i), find = (i) => { while (root[i] !== i) { root[i] = root[root[i]]; i = root[i]; } return i; };
  for (let i = 0; i < mesh.idx.length; i += 3) { const a = find(mesh.idx[i]); root[find(mesh.idx[i + 1])] = a; root[find(mesh.idx[i + 2])] = a; }
  const size = new Uint32Array(nv);
  for (let i = 0; i < nv; i++) size[find(i)]++;
  const map = new Int32Array(nv).fill(-1), pos = [], nrm = [], idx = [];
  let crumbs = 0;
  for (let i = 0; i < mesh.idx.length; i += 3) {
    if (size[find(mesh.idx[i])] < 200) { crumbs++; continue; }
    for (let k = 0; k < 3; k++) {
      const v = mesh.idx[i + k];
      if (map[v] < 0) { map[v] = pos.length / 3; for (let c = 0; c < 3; c++) { pos.push(mesh.pos[v * 3 + c]); nrm.push(mesh.nrm[v * 3 + c]); } }
      idx.push(map[v]);
    }
  }
  const bytes = gzipSync(encodeSculpt({ pos, nrm, cav: new Float32Array(pos.length / 3), idx }), { level: 6 });
  writeFileSync(resolve(String(args.out)), bytes);
  let lo = Infinity, hi = -Infinity;
  for (let i = 1; i < pos.length; i += 3) { lo = Math.min(lo, pos[i]); hi = Math.max(hi, pos[i]); }
  console.log(`  cast: ${idx.length / 3} triangles (${crumbs} in crumbs dropped), y ${lo.toFixed(3)}..${hi.toFixed(3)} m, ${(bytes.length / 1e6).toFixed(1)} MB, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
