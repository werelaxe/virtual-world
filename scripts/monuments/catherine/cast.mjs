#!/usr/bin/env node
/**
 * The figures of the Catherine monument in clay: look at one while it is made, or cast it for scripts/pack-statue.mjs.
 *
 *   node scripts/monuments/catherine/cast.mjs <part> --png=<file> [--cell=0.012] [--views=front,left,30/-12] [--size=640] [--zoom=x,y,z,span]
 *   node scripts/monuments/catherine/cast.mjs <part> --png=<file> --photo=m126,<x0>,<y0>,<x1>,<y1>[,<scale>]      through the camera of a photograph (poses.js), that part of the picture
 *   node scripts/monuments/catherine/cast.mjs <part> --out=<file>.vws [--cell=0.0045]                             in metres of the monument
 *   --keep=<file> / --use=<file>: write the coarse mesh and use it again for other views;  --threads=3
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { startPool } from '../../horse-tamers/lib/pool.js';
import { renderView } from '../../horse-tamers/lib/raster.js';
import { writePNG } from '../../horse-tamers/lib/png.js';
import { encodeSculpt } from '../../../src/world/landmark/sculptFormat.js';
import { CAMERAS, POSES } from './poses.js';

const args = {}, names = [];
for (const a of process.argv.slice(2)) { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); if (m) args[m[1]] = m[2] ?? true; else names.push(a); }
if (!names.length || !(args.png || args.out)) { console.error('usage: node scripts/monuments/catherine/cast.mjs <part> (--png=<file> | --out=<file>.vws)'); process.exit(2); }
const url = new URL('../catherine.js', import.meta.url).href, part = names[0], params = { part }, t0 = Date.now(), mod = await import(url), scale = mod.scaleOf(part);
let mesh, field;
if (args.use) { const b = readFileSync(resolve(String(args.use))), h = new Uint32Array(b.buffer.slice(b.byteOffset, b.byteOffset + 8)), f = (o, n) => b.buffer.slice(b.byteOffset + o, b.byteOffset + o + n * 4); let o = 8; mesh = {}; for (const [k, n, T] of [['pos', h[0] * 3, Float32Array], ['nrm', h[0] * 3, Float32Array], ['ao', h[0] * 3, Float32Array], ['idx', h[1], Uint32Array]]) { mesh[k] = new T(f(o, n)); o += n * 4; } } else {
  field = mod.build(params);
  const cell = Number(args.cell || (args.out ? 0.0045 : 0.012)), pool = await startPool(url, 'build', params, Number(args.threads || 3));
  mesh = await pool.polygonise({ bounds: args.box ? args.box.split(',').map(Number) : field.b.map((v, i) => v + (i < 3 ? -0.03 : 0.03)), cell, safety: Number(args.safety || 1.9), field, aoRadii: args.png || args.keep ? [0.012, 0.035, 0.09] : null });
  await pool.close();
  console.log(`${part}: ${mesh.pos.length / 3} vertices, ${mesh.idx.length / 3} triangles, bounds ${field.b.map((v) => v.toFixed(2))}, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
/** The part of a photograph that holds a figure (or its head), from the joints. */
function around(c, J, high, head) {
  const a = J.az * Math.PI / 180, y = c.yaw * Math.PI / 180, p = c.pitch * Math.PI / 180, r = c.roll * Math.PI / 180, D = [-Math.sin(y) * Math.cos(p), -Math.sin(p), -Math.cos(y) * Math.cos(p)], X = [Math.cos(y), 0, -Math.sin(y)], Y = [X[1] * D[2] - X[2] * D[1], X[2] * D[0] - X[0] * D[2], X[0] * D[1] - X[1] * D[0]], up = [-Y[0] * -1, -Y[1] * -1, -Y[2] * -1], b = [1e9, 1e9, -1e9, -1e9];
  const U = up[1] < 0 ? up.map((v) => -v) : up;
  for (const [k, q] of Object.entries(J)) { if (k === 'az' || (head && k !== 'H')) continue; const w = [q[0] * Math.cos(a) + q[2] * Math.sin(a), q[1], -q[0] * Math.sin(a) + q[2] * Math.cos(a)], d = w.map((v, i) => v - c.eye[i]), z = d[0] * D[0] + d[1] * D[1] + d[2] * D[2], u = (d[0] * X[0] + d[1] * X[1] + d[2] * X[2]) / z * c.focal, v = (d[0] * U[0] + d[1] * U[1] + d[2] * U[2]) / z * c.focal, m = (head ? 0.26 : k === 'H' ? 0.17 : 0.09) / z * c.focal, sx = c.size[0] / 2 + u * Math.cos(r) + v * Math.sin(r) * 0, sy = c.size[1] / 2 - v; b[0] = Math.min(b[0], sx - m); b[1] = Math.min(b[1], sy - m); b[2] = Math.max(b[2], sx + m); b[3] = Math.max(b[3], sy + m); }
  const B = [Math.max(0, b[0]), Math.max(0, b[1]), Math.min(c.size[0], b[2]), Math.min(c.size[1], b[3])].map(Math.round); return [...B, Math.round(high / (B[3] - B[1]) * 100) / 100];
}
const nv = mesh.pos.length / 3;
if (args.keep) writeFileSync(resolve(String(args.keep)), Buffer.concat([new Uint32Array([nv, mesh.idx.length]), Float32Array.from(mesh.pos), Float32Array.from(mesh.nrm), Float32Array.from(mesh.ao), Uint32Array.from(mesh.idx)].map((a) => Buffer.from(a.buffer))));
if (args.png) {
  const col = new Uint8Array(nv * 3), tone = String(args.tone || '1,0.9,0.74').split(',').map(Number), b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < nv; i++) { const v = 30 + 96 * (0.35 * mesh.ao[i * 3] + 0.35 * mesh.ao[i * 3 + 1] + 0.3 * mesh.ao[i * 3 + 2]); for (let k = 0; k < 3; k++) { col[i * 3 + k] = v * tone[k]; const p = mesh.pos[i * 3 + k]; if (p < b[k]) b[k] = p; if (p > b[k + 3]) b[k + 3] = p; } }
  mesh.col = col;
  const H = Number(args.size || 640), list = [], look = { ss: 2, spec: 1, bg0: [0.45, 0.47, 0.5], bg1: [0.62, 0.62, 0.62], sky: 0.55, fill: 0.35, key: 1.5, light: args.light ? args.light.split(',').map(Number) : [-0.5, 0.8, 0.5] };
  const boxes = [];
  for (const ph of args.photo ? String(args.photo).split(';') : []) {
    let [n, x0, y0, x1, y1, k = 1] = ph.split(','); [x0, y0, x1, y1, k] = [x0, y0, x1, y1, k].map(Number); if (!(x1 > 0)) { [x0, y0, x1, y1, k] = around(CAMERAS[n], POSES[part], Number(args.high || 900), y0 === 0 || x0 === 0); } boxes.push([n, x0, y0, x1, y1, k].join(','));
    const c = CAMERAS[n], a = -(POSES[part.split('-')[0]]?.az || 0) * Math.PI / 180, yaw = c.yaw + a * 180 / Math.PI, ca = Math.cos(a), sa = Math.sin(a), e = [c.eye[0] * ca + c.eye[2] * sa, c.eye[1], -c.eye[0] * sa + c.eye[2] * ca], w = Math.round((x1 - x0) * k), h = Math.round((y1 - y0) * k), p = c.pitch * Math.PI / 180, y = yaw * Math.PI / 180, dist = 2, dir = [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)];
    list.push([renderView(mesh, { ...look, width: w, height: h, yaw, pitch: c.pitch, roll: c.roll, dist, target: e.map((v, i) => v - dir[i] * dist), span: h * dist / (c.focal * k), centre: [(c.size[0] / 2 - x0) / (x1 - x0), (c.size[1] / 2 - y0) / (y1 - y0)] }), w, h]);
  }
  if (boxes.length) console.log('BOXES ' + boxes.join(';'));
  if (!args.photo) for (const v of String(args.views || 'front,left').split(',')) {
    const [y, p] = v.split('/'), yaw = { left: 90, right: -90, front: 0, back: 180, fl: 40, fr: -40, bl: 140, br: -140 }[y] ?? Number(y), z = args.zoom ? args.zoom.split(',').map(Number) : null, span = z ? z[3] : Math.max(b[4] - b[1], b[5] - b[2], b[3] - b[0]) * 1.06;
    list.push([renderView(mesh, { ...look, width: H, height: H, yaw, pitch: Number(p ?? args.pitch ?? -6), dist: Number(args.dist || 12), span, target: z ? z.slice(0, 3) : [0, 1, 2].map((i) => (b[i] + b[i + 3]) / 2) }), H, H]);
  }
  const W = list.reduce((s, l) => s + l[1] + 4, -4), HH = Math.max(...list.map((l) => l[2])), sheet = new Uint8Array(W * HH * 3); let x = 0;
  for (const [img, w, h] of list) { for (let y = 0; y < h; y++) sheet.set(img.subarray(y * w * 3, (y + 1) * w * 3), (y * W + x) * 3); x += w + 4; }
  writePNG(resolve(String(args.png)), W, HH, sheet);
}
if (args.out) {
  // loose crumbs (a strand thinner than a cell breaks into beads) go: only pieces of some size stay
  const root = Int32Array.from({ length: nv }, (_, i) => i), find = (i) => { while (root[i] !== i) { root[i] = root[root[i]]; i = root[i]; } return i; };
  for (let i = 0; i < mesh.idx.length; i += 3) { const a = find(mesh.idx[i]); root[find(mesh.idx[i + 1])] = a; root[find(mesh.idx[i + 2])] = a; }
  const size = new Uint32Array(nv), map = new Int32Array(nv).fill(-1), pos = [], nrm = [], idx = []; let crumbs = 0;
  for (let i = 0; i < nv; i++) size[find(i)]++;
  for (let i = 0; i < mesh.idx.length; i += 3) {
    if (size[find(mesh.idx[i])] < 400) { crumbs++; continue; }
    for (let k = 0; k < 3; k++) { const v = mesh.idx[i + k]; if (map[v] < 0) { map[v] = pos.length / 3; for (let c = 0; c < 3; c++) { pos.push(mesh.pos[v * 3 + c] * scale); nrm.push(mesh.nrm[v * 3 + c]); } } idx.push(map[v]); }
  }
  const bytes = gzipSync(encodeSculpt({ pos, nrm, cav: new Float32Array(pos.length / 3), idx }), { level: 6 });
  writeFileSync(resolve(String(args.out)), bytes);
  let lo = Infinity, hi = -Infinity; for (let i = 1; i < pos.length; i += 3) { lo = Math.min(lo, pos[i]); hi = Math.max(hi, pos[i]); }
  console.log(`  cast: ${idx.length / 3} triangles (${crumbs} in crumbs dropped), y ${lo.toFixed(3)}..${hi.toFixed(3)} m, ${(bytes.length / 1e6).toFixed(1)} MB, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
