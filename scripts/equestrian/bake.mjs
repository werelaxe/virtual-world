#!/usr/bin/env node
/**
 * The equestrian monuments and what is cast with them, modelled in clay (groups/<group>.js): look at one while it is being
 * made, or cast it for scripts/pack-statue.mjs. Nothing of this folder travels to the player; the city draws the `.vws` files.
 *
 *   node scripts/equestrian/bake.mjs <group>[:<piece>] --png=<file> [--cell=0.02] [--views=left,30/-12] [--zoom=x,y,z,span] [--size=900x700]
 *   node scripts/equestrian/bake.mjs <group>[:<piece>] --out=<file>.vws
 *   node scripts/pack-statue.mjs <recipe>.sculpt.json --source=<file>.vws
 *   --ao: hollows darker in the pictures (slow), --threads=3, --keep=<file> / --from=<file>: keep the mesh of a cast, look at a kept one
 *
 * A group exports `cast` = `{ cell, edge, stretch?, lift? }`, `model(C, params)`, which puts masses into the clay and returns what
 * `trim(g, state, params)` needs to dress them; `state.fine` are the balls that are cast with cells half as wide.
 */
import { writeFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { serialize, deserialize } from 'node:v8';
import { MeshoptSimplifier as simplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { startPool } from '../horse-tamers/lib/pool.js';
import { renderView } from '../horse-tamers/lib/raster.js';
import { writePNG } from '../horse-tamers/lib/png.js';
import { encodeSculpt } from '../../src/world/landmark/sculptFormat.js';
import { EventEmitter } from 'node:events';
import { castFine, tidy } from './lib/cast.js';
import { dressed } from './lib/field.js';

EventEmitter.defaultMaxListeners = 0; // the pool listens anew to its workers for every run
const args = {}, names = [];
for (const a of process.argv.slice(2)) { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); if (m) args[m[1]] = m[2] ?? true; else names.push(a); }
if (!names.length || !(args.png || args.out || args.keep)) { console.error('usage: node scripts/equestrian/bake.mjs <group>[:<piece>] (--png=<file> | --out=<file>.vws)'); process.exit(2); }
const [group, piece] = names[0].split(':'), params = { piece }, t0 = Date.now(), took = () => `${((Date.now() - t0) / 1000).toFixed(0)} s`;
let mesh, cast;
if (args.from) ({ mesh, cast } = deserialize(readFileSync(args.from)));
else {
  const { mod, C, state, parts } = await dressed(group, params, Number(args.edge) || 0);
  cast = { ...mod.cast, ...state.cast };
  const cell = Number(args.cell || cast.cell), b = C.bounds();
  for (const { tree } of parts) for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], tree.B[k]); b[k + 3] = Math.max(b[k + 3], tree.B[k + 3]); }
  console.log(`${names[0]}: ${C.L.length} masses, ${parts.length} parts of ${parts.reduce((n, p) => n + p.tree.n, 0)} triangles, ${took()}`);
  const pool = await startPool(new URL('./lib/field.js', import.meta.url).href, 'field', { group, params, parts }, Number(args.threads || 3));
  console.log(`  the workers are ready, ${took()}`);
  const box = args.box ? args.box.split(',').map(Number) : b.map((v, i) => v + (i < 3 ? -2 : 2) * cell);
  const raw = await castFine(pool, { bounds: box, cell, fine: args.even ? [] : state.fine || [], safety: cast.safety || 2, aoRadii: args.ao ? [0.012, 0.04] : null, say: (what) => console.log(`  ${what}, ${took()}`) });
  await pool.close();
  mesh = tidy(raw);
  // the frame of the monument: some groups are drawn out along the horse, some stand on a plate
  const sx = cast.stretch || [1, 1, 1], up = cast.lift || 0;
  for (let i = 0; i < mesh.pos.length; i += 3) {
    let l = 0;
    for (let k = 0; k < 3; k++) { mesh.pos[i + k] = mesh.pos[i + k] * sx[k] + (k === 1 ? up : 0); mesh.nrm[i + k] /= sx[k]; l += mesh.nrm[i + k] ** 2; }
    l = Math.sqrt(l) || 1;
    for (let k = 0; k < 3; k++) mesh.nrm[i + k] /= l;
  }
  console.log(`  cast in ${cell} m: ${mesh.pos.length / 3} vertices, ${mesh.idx.length / 3} triangles, ${raw.seam} in the seam, ${mesh.crumbs} in crumbs dropped, ${raw.dropped} holes, ${took()}`);
}
if (args.keep) writeFileSync(resolve(args.keep), serialize({ mesh, cast }));
if (args.png) picture();
if (args.out) await write();

function picture() {
  const nv = mesh.pos.length / 3, col = new Uint8Array(nv * 3), tone = String(args.tone || '1,0.98,0.92').split(',').map(Number), b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  for (let i = 0; i < nv; i++) {
    const v = mesh.ao ? 30 + 90 * (0.45 * mesh.ao[i * 2] + 0.55 * mesh.ao[i * 2 + 1]) : 105;
    for (let k = 0; k < 3; k++) { col[i * 3 + k] = v * tone[k]; b[k] = Math.min(b[k], mesh.pos[i * 3 + k]); b[k + 3] = Math.max(b[k + 3], mesh.pos[i * 3 + k]); }
  }
  mesh.col = col;
  const [w, h] = String(args.size || '900x700').split('x').map(Number), list = [], zooms = args.zoom ? args.zoom.split(';').map((z) => z.split(',').map(Number)) : [null];
  String(args.views || 'left,right,front,back').split(',').forEach((v, n) => {
    const [y, p] = v.split('/'), yaw = { left: 90, right: -90, front: 0, back: 180, fl: 40, fr: -40, bl: 140, br: -140 }[y] ?? Number(y), z = zooms[Math.min(n, zooms.length - 1)];
    const span = z ? z[3] : Math.max(b[4] - b[1], (Math.max(b[5] - b[2], b[3] - b[0]) * h) / w) * 1.06;
    list.push(renderView(mesh, { width: w, height: h, yaw, pitch: Number(p ?? args.pitch ?? -6), dist: Number(args.dist || 30), span, target: z ? z.slice(0, 3) : [0, 1, 2].map((i) => (b[i] + b[i + 3]) / 2), ss: 2, spec: 1, bg0: [0.45, 0.55, 0.7], bg1: [0.75, 0.8, 0.85], sky: 0.5, fill: 0.3, key: 1.6, light: String(args.light || '-0.5,0.8,0.5').split(',').map(Number) }));
  });
  const cols = Number(args.cols || Math.min(list.length, 2)), rows = Math.ceil(list.length / cols), W = cols * (w + 4) - 4, H = rows * (h + 4) - 4, sheet = new Uint8Array(W * H * 3);
  list.forEach((img, n) => { for (let y = 0; y < h; y++) sheet.set(img.subarray(y * w * 3, (y + 1) * w * 3), ((y + Math.floor(n / cols) * (h + 4)) * W + (n % cols) * (w + 4)) * 3); });
  writePNG(resolve(String(args.png)), W, H, sheet);
}

async function write() {
  let { pos, nrm, idx } = mesh;
  if (pos.length / 3 > 1000000) { // the format holds 2^20 vertices: what lies flat gives some of its triangles
    await simplifier.ready;
    const [less] = simplifier.simplify(idx, pos, 3, 1900000 * 3, 0.0004, []);
    ({ pos, nrm, idx } = tidy({ pos, nrm, idx: less }, 1));
  }
  const bytes = gzipSync(encodeSculpt({ pos, nrm, cav: new Float32Array(pos.length / 3), idx }), { level: 4 });
  writeFileSync(resolve(String(args.out)), bytes);
  let lo = Infinity, hi = -Infinity;
  for (let i = 1; i < pos.length; i += 3) { lo = Math.min(lo, pos[i]); hi = Math.max(hi, pos[i]); }
  console.log(`  written: ${idx.length / 3} triangles, y ${lo.toFixed(3)}..${hi.toFixed(3)} m, ${(bytes.length / 1e6).toFixed(1)} MB, ${took()}`);
}
