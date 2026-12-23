#!/usr/bin/env node
/**
 * The statues of the Summer Garden modelled in code (implicit clay, scripts/garden-statues/statues/<name>.js): look at one
 * while it is being made, and cast it into the dense mesh that `scripts/pack-statue.mjs` bakes.
 *
 *   node scripts/garden-statues/sculpt.mjs <name> --preview=<file>.png [--cell=4] [--views=museum,front,left] [--height=760]
 *        [--parts=head,bust] [--box=x0,y0,z0,x1,y1,z1]            a look without a browser (cell in millimetres)
 *   node scripts/garden-statues/sculpt.mjs <name> --out=<file>.vws [--cell=2.8]
 *   node scripts/pack-statue.mjs src/cities/spb/landmarks/summer-garden/sculpts/<name>.sculpt.json --source=<file>.vws
 *   --from=<file>.vws previews a mesh cast earlier; --threads=3
 * A statue that exports `FINE` is cast in cells half as wide above that height (its head: lib/cast.js); --fine does it in a preview.
 *
 * A file holds a million vertices; a cloak that is hollow has an inside too and needs --cell=3.3. A cast that would not fit says so half way and names the cell.
 * A statue that exports `CLOSE` (`[{ box, rounds }]`: its eyes, lips and the tip of the nose) has the cast cut finer there and laid on the clay again (`closer` in lib/cast.js).
 * A statue that exports `CLOSED = true` has the gaps of the sampled band closed (deep laps, lib/mantle.js, leave pinholes in the grooves otherwise).
 *
 * A statue module exports `build(params)` (the field; `params.parts` limits it to some parts), `BOUNDS` and `VIEWS`
 * (cameras of the software renderer: yaw 0 = in front, 90 = at the left hand of the figure).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { startPool } from '../horse-tamers/lib/pool.js';
import { renderView } from '../horse-tamers/lib/raster.js';
import { writePNG } from '../horse-tamers/lib/png.js';
import { castSplit, closer } from './lib/cast.js';
import { encodeSculpt, openSculpt } from '../../src/world/landmark/sculptFormat.js';

const args = {}, names = [];
for (const a of process.argv.slice(2)) { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); if (m) args[m[1]] = m[2] ?? true; else names.push(a); }
if (!names.length) { console.error('usage: node scripts/garden-statues/sculpt.mjs <name> --preview=<png> | --out=<vws>'); process.exit(2); }
const url = (names[0].includes('/') ? pathToFileURL(resolve(names[0])) : new URL(`./statues/${names[0]}.js`, import.meta.url)).href, mod = await import(url), t0 = Date.now();
const secs = () => `${((Date.now() - t0) / 1000).toFixed(0)} s`;

let mesh;
if (args.from) {
  mesh = await openSculpt(readFileSync(resolve(args.from)));
} else {
  const params = { parts: args.parts ? String(args.parts).split(',') : null };
  const pool = await startPool(url, 'build', params, Number(args.threads || 3));
  const bounds = args.box ? args.box.split(',').map(Number) : mod.BOUNDS, split = args.fine === true ? mod.FINE : args.fine ? Number(args.fine) : args.out ? mod.FINE : null;
  const job = { bounds, cell: Number(args.cell || (args.out ? (split ? 2.8 : 2.5) : 4)) / 1000, safety: Number(args.safety || (args.out ? 2 : 1.25)), aoRadii: args.out ? null : [0.004, 0.012, 0.035, 0.1], field: mod.CLOSED && !args.box ? mod.build(params) : null };
  mesh = crumbs(await (split ? castSplit(pool, { ...job, split, limit: args.out ? 1 << 20 : Infinity }) : pool.polygonise(job)));
  if (args.out && mod.CLOSE) mesh = await closer(pool, mesh, split ? job.cell / 2 : job.cell, mod.CLOSE);
  await pool.close();
}
console.log(`${names[0]}: ${mesh.pos.length / 3} vertices, ${mesh.idx.length / 3} triangles, ${mesh.dropped || 0} holes, ${secs()}`);

/** Loose crumbs (a strand thinner than a cell breaks into beads) go: only pieces of some size stay. */
function crumbs(m, least = 300) {
  const n = m.pos.length / 3, root = Int32Array.from({ length: n }, (_, i) => i), size = new Uint32Array(n);
  const find = (i) => { while (root[i] !== i) { root[i] = root[root[i]]; i = root[i]; } return i; };
  for (let i = 0; i < m.idx.length; i += 3) { const a = find(m.idx[i]); root[find(m.idx[i + 1])] = a; root[find(m.idx[i + 2])] = a; }
  for (let i = 0; i < n; i++) size[find(i)]++;
  const keep = [];
  for (let i = 0; i < m.idx.length; i += 3) if (size[find(m.idx[i])] >= least) keep.push(m.idx[i], m.idx[i + 1], m.idx[i + 2]);
  return { ...m, idx: Uint32Array.from(keep) };
}

if (args.out) {
  // only the vertices that are used
  const map = new Int32Array(mesh.pos.length / 3).fill(-1), pos = [], nrm = [], idx = new Uint32Array(mesh.idx.length);
  mesh.idx.forEach((v, i) => {
    if (map[v] < 0) { map[v] = pos.length / 3; for (let c = 0; c < 3; c++) { pos.push(mesh.pos[v * 3 + c]); nrm.push(mesh.nrm[v * 3 + c]); } }
    idx[i] = map[v];
  });
  const bytes = gzipSync(encodeSculpt({ pos, nrm, cav: new Float32Array(pos.length / 3), idx }), { level: 6 });
  mkdirSync(dirname(resolve(args.out)), { recursive: true });
  writeFileSync(resolve(args.out), bytes);
  let hi = -Infinity;
  for (let i = 1; i < pos.length; i += 3) hi = Math.max(hi, pos[i]);
  console.log(`${args.out}: ${pos.length / 3} vertices, ${idx.length / 3} triangles, ${hi.toFixed(3)} m high, ${(bytes.length / 1e6).toFixed(1)} MB, ${secs()}`);
}

if (args.preview) {
  const nv = mesh.pos.length / 3, col = new Uint8Array(nv * 3), W = [0.2, 0.25, 0.3, 0.25], lin = [0.92, 0.85, 0.74];
  const srgb = (x) => Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055));
  for (let i = 0; i < nv; i++) {
    let a = 0;
    if (mesh.ao) for (let r = 0; r < 4; r++) a += W[r] * mesh.ao[i * 4 + r];
    else a = 1 - (mesh.cav ? mesh.cav[i] : 0);
    const s = 0.12 + 0.88 * Math.min(1, a * 1.02) ** 1.8;
    for (let c = 0; c < 3; c++) col[i * 3 + c] = srgb(lin[c] * s);
  }
  mesh.col = col;
  const h = Number(args.height || 760);
  const list = String(args.views || 'museum,front,left,back,right').split(',').map((n) => {
    const v = mod.VIEWS[n];
    if (!v) throw new Error(`no view ${n}`);
    const w = Math.round(h * v.aspect);
    return [w, renderView(mesh, { ...v, width: w, height: h })];
  });
  const total = list.reduce((s, [w]) => s + w + 4, -4), sheet = new Uint8Array(total * h * 3).fill(20);
  let x = 0;
  for (const [w, img] of list) { for (let y = 0; y < h; y++) sheet.set(img.subarray(y * w * 3, (y + 1) * w * 3), (y * total + x) * 3); x += w + 4; }
  mkdirSync(dirname(resolve(args.preview)), { recursive: true });
  writePNG(resolve(args.preview), total, h, sheet);
  console.log(`${args.preview} ${secs()}`);
}
