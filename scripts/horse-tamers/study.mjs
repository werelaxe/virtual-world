#!/usr/bin/env node
/**
 * Look at a group while it is being made: polygonise it coarsely and draw it with the software renderer.
 *
 *   node scripts/horse-tamers/study.mjs <group> [--cell=0.012] [--out=.shots/x.png] [--views=photo,left,right,front,back]
 *        [--zoom=x,y,z,span] [--yaw=..] [--threads=3]
 *
 * `photo` is the camera of the reference photograph (the group's `CAM`); `--cams=a,b --dir=<folder>` draws the group from the
 * cameras `VIEWS[a]`, `VIEWS[b]` of the module, one picture `<folder>/<group>-<a>.png` each, for tools that lay them over photographs.
 */
import { resolve } from 'node:path';
import { startPool } from './lib/pool.js';
import { lens, unbend } from './lib/lens.js';
import { renderView } from './lib/raster.js';
import { writePNG } from './lib/png.js';

const args = {}, names = [];
for (const a of process.argv.slice(2)) { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); if (m) args[m[1]] = m[2] ?? true; else names.push(a); }
const name = names[0];
const url = new URL(`./groups/${name}.js`, import.meta.url).href;
const mod = await import(url);
const entry = args.entry || 'build';
const t0 = Date.now();
const params = {};
if (args.lens) params.lens = args.lens === true ? mod.LENS : (([x, y, z, r, m]) => ({ c: [x, y, z], r, m }))(args.lens.split(',').map(Number));   // cast that ball finer, lib/lens.js
const built = await mod[entry]({}), field = params.lens ? lens(built, params.lens) : built;
const b = field.b.map((v, i) => v + (i < 3 ? -0.03 : 0.03));
const pool = await startPool(url, entry, params, Number(args.threads || 3));
const mesh = await pool.polygonise({ bounds: args.box ? args.box.split(',').map(Number) : b, cell: Number(args.cell || 0.012), aoRadii: [0.01, 0.03, 0.08] });
await pool.close();
if (params.lens) unbend(mesh.pos, mesh.nrm, params.lens);
const nv = mesh.pos.length / 3, col = new Uint8Array(nv * 3);
for (let i = 0; i < nv; i++) {
  const o = 0.3 * mesh.ao[i * 3] + 0.35 * mesh.ao[i * 3 + 1] + 0.35 * mesh.ao[i * 3 + 2];
  const v = Math.round(30 + 85 * o);
  col[i * 3] = v; col[i * 3 + 1] = v * 0.98; col[i * 3 + 2] = v * 0.93;
}
mesh.col = col;
console.log(`${name}: ${nv} vertices, ${mesh.idx.length / 3} triangles, bounds ${b.map((v) => v.toFixed(2))}, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
const mid = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2];
const LOOK = { bg0: [0.45, 0.55, 0.7], bg1: [0.75, 0.8, 0.85], sky: 0.5, fill: 0.3, key: 1.6 };
const H = Number(args.height || 640);
const views = String(args.views || 'photo').split(',');
const list = [];
for (const v of views) {
  if (v === 'photo') {
    const c = mod.CAM, d = 5, W = Math.round(H * 1.5);
    list.push([W, renderView(mesh, { width: W, height: H, yaw: c.yaw, pitch: c.pitch, dist: d, span: 640 * d / c.focal, target: [0, 1, 2].map((i) => c.eye[i] - c.dir[i] * d), ss: 2, spec: 1, ...LOOK, light: [-0.4, 0.9, 0.35] })]);
  } else {
    const yaw = { left: 90, right: -90, front: 0, back: 180, fl: 45, fr: -45, bl: 135, br: -135 }[v] ?? Number(v);
    const z = args.zoom ? args.zoom.split(',').map(Number) : null;
    const span = z ? z[3] : Math.max(b[4] - b[1], 0) * 1.1;
    const W = Number(args.width || H);
    list.push([W, renderView(mesh, { width: W, height: H, yaw, pitch: Number(args.pitch ?? -8), dist: 9, span, target: z ? z.slice(0, 3) : mid, ss: 2, spec: 1, ...LOOK, light: [-0.5, 0.8, 0.5] })]);
  }
}
if (args.cams) for (const v of String(args.cams).split(',')) {
  const c = mod.VIEWS[v].cam, d = 5, k = Number(args.k || 1.5), W = Math.round(2 * c.cx * k), h = Math.round(2 * c.cy * k), a = -(c.roll || 0) * Math.PI / 180, co = Math.cos(a), si = Math.sin(a), D = c.dir;
  const spin = (A, o) => { const out = new Float32Array(A.length); for (let i = 0; i < A.length; i += 3) { const p = [A[i] - o[0], A[i + 1] - o[1], A[i + 2] - o[2]], q = p[0] * D[0] + p[1] * D[1] + p[2] * D[2], x = [D[1] * p[2] - D[2] * p[1], D[2] * p[0] - D[0] * p[2], D[0] * p[1] - D[1] * p[0]]; for (let j = 0; j < 3; j++) out[i + j] = p[j] * co + x[j] * si + D[j] * q * (1 - co) + o[j]; } return out; };
  const m = a ? { ...mesh, pos: spin(mesh.pos, c.eye), nrm: spin(mesh.nrm, [0, 0, 0]) } : mesh;
  writePNG(resolve(args.dir || '.', `${name}-${v}.png`), W, h, renderView(m, { width: W, height: h, yaw: c.yaw, pitch: c.pitch, dist: d, span: 2 * c.cy * d / c.focal, target: [0, 1, 2].map((i) => c.eye[i] - D[i] * d), ss: 2, spec: 1, ...LOOK, light: [-0.4, 0.9, 0.35] }));
}
const TW = list.reduce((a, [w]) => a + w + 4, -4), sheet = new Uint8Array(TW * H * 3);
let x = 0;
for (const [w, img] of list) { for (let y = 0; y < H; y++) sheet.set(img.subarray(y * w * 3, (y + 1) * w * 3), (y * TW + x) * 3); x += w + 4; }
const out = resolve(args.out || `.shots/horse-tamers-${name}.png`);
writePNG(out, TW, H, sheet);
console.log(out);
