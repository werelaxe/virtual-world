#!/usr/bin/env node
/**
 * Look at a baked level (.bin) or a sculpt master (.sclp) with the software renderer.
 *   node scripts/sculpt/view.mjs <mesh> [<mesh2>...] --out=x.png --views=front,three,left,right,back
 *     --box=cx,cy,cz,span   a close-up window instead of the whole figure     --size=WxH per view   --stats
 */
import { readAny } from './lib/pack.js';
import { renderSheet } from './lib/raster.js';

const files = [], opt = {};
for (const a of process.argv.slice(2)) {
  if (a.startsWith('--')) { const [k, v] = a.slice(2).split('='); opt[k] = v ?? true; } else files.push(a);
}
const YAW = { front: 0, three: -16, threeL: 30, threeR: -40, left: 90, right: -90, back: 180, backL: 140, backR: -140 };
const meshes = files.map((f) => readAny(f));
const [w, h] = (opt.size || '380x760').split('x').map(Number);
const views = [];
for (let m = 0; m < meshes.length; m++) {
  const mesh = meshes[m];
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < mesh.pos.length; i++) { const k = i % 3; if (mesh.pos[i] < lo[k]) lo[k] = mesh.pos[i]; if (mesh.pos[i] > hi[k]) hi[k] = mesh.pos[i]; }
  if (opt.stats) {
    let cmin = 255, cmax = 0, sum = 0;
    for (let i = 0; i < mesh.col.length; i += 3) { cmin = Math.min(cmin, mesh.col[i]); cmax = Math.max(cmax, mesh.col[i]); sum += mesh.col[i]; }
    console.log(files[m], 'verts', mesh.pos.length / 3, 'tris', mesh.idx.length / 3, 'bbox', lo.map((v) => v.toFixed(3)), hi.map((v) => v.toFixed(3)), 'red', cmin, cmax, (sum / (mesh.col.length / 3)).toFixed(1));
  }
  const box = opt.box ? opt.box.split(',').map(Number) : [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2, (hi[1] - lo[1]) * 1.06];
  for (const name of (opt.views || 'front,three,left,back,right').split(',')) {
    const yaw = name in YAW ? YAW[name] : Number(name);
    views.push({ mesh: m, yaw, pitch: Number(opt.pitch || 0), target: box.slice(0, 3), span: box[3], dist: Number(opt.dist || 7), exposure: Number(opt.exposure || 1) });
  }
}
if (opt.out) {
  const t = Date.now();
  renderSheet(opt.out, meshes, views, { width: w, height: h, cols: Number(opt.cols || views.length) });
  console.log('wrote', opt.out, Date.now() - t, 'ms');
}
