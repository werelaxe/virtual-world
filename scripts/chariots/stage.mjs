#!/usr/bin/env node
/**
 * A whole chariot group beside its photograph: casts the parts coarsely (kept between runs), puts them where the group module's
 * `STAGE` says and draws them with the software renderer from the camera of the photograph.
 *
 *   node scripts/chariots/stage.mjs <group> --png=<file> [--cast=<part>,<part>|all] [--cell=0.04] [--view=photo] [--photo=<crop.png>]
 *
 * `STAGE` = [{ part, at: [x, y, z], yaw, mirror }], `VIEWS` = { name: { target, yaw, pitch, dist, span, size: [w, h], light } }.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { startPool } from '../horse-tamers/lib/pool.js';
import { renderView } from '../horse-tamers/lib/raster.js';
import { writePNG } from '../horse-tamers/lib/png.js';

const args = {}, names = [];
for (const a of process.argv.slice(2)) { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); if (m) args[m[1]] = m[2] ?? true; else names.push(a); }
const url = new URL(`./groups/${names[0]}.js`, import.meta.url).href, mod = await import(url), cell = Number(args.cell || 0.04);
const dir = resolve(String(args.cache || '.shots/w4-chariots/cast'));
mkdirSync(dir, { recursive: true });
const stage = mod.STAGE.filter((q) => !args.parts || String(args.parts).split(',').includes(q.part)), parts = [...new Set(stage.map((q) => q.part))], fresh = args.cast === 'all' ? parts : String(args.cast || '').split(',');
const meshes = {};
for (const part of parts) {
  const file = `${dir}/${names[0]}-${part}.bin`;
  if (fresh.includes(part) || !existsSync(file)) {
    const t0 = Date.now(), field = await mod.build({ part });
    const pool = await startPool(url, 'build', { part }, Number(args.threads || 3));
    const m = await pool.polygonise({ bounds: field.b.map((v, i) => v + (i < 3 ? -0.05 : 0.05)), cell, safety: 1.9, aoRadii: [0.03, 0.09, 0.25] });
    await pool.close();
    const nv = m.pos.length / 3, buf = Buffer.alloc(8 + nv * 27 + m.idx.length * 4);
    buf.writeUInt32LE(nv, 0); buf.writeUInt32LE(m.idx.length, 4);
    Buffer.from(m.pos.buffer, m.pos.byteOffset, nv * 12).copy(buf, 8);
    Buffer.from(m.nrm.buffer, m.nrm.byteOffset, nv * 12).copy(buf, 8 + nv * 12);
    for (let i = 0; i < nv * 3; i++) buf[8 + nv * 24 + i] = Math.round(255 * Math.min(1, Math.max(0, m.ao[i])));
    Buffer.from(m.idx.buffer, m.idx.byteOffset, m.idx.length * 4).copy(buf, 8 + nv * 27);
    writeFileSync(file, buf);
    console.log(`${part}: ${nv} vertices, ${field.b.map((v) => v.toFixed(2))}, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  }
  const b = readFileSync(file), nv = b.readUInt32LE(0), ni = b.readUInt32LE(4), cut = (o, n) => b.buffer.slice(b.byteOffset + o, b.byteOffset + o + n);
  meshes[part] = { pos: new Float32Array(cut(8, nv * 12)), nrm: new Float32Array(cut(8 + nv * 12, nv * 12)), ao: new Uint8Array(cut(8 + nv * 24, nv * 3)), idx: new Uint32Array(cut(8 + nv * 27, ni * 4)) };
}
let NV = 0, NI = 0;
for (const q of stage) { NV += meshes[q.part].pos.length / 3; NI += meshes[q.part].idx.length; }
const all = { pos: new Float32Array(NV * 3), nrm: new Float32Array(NV * 3), col: new Uint8Array(NV * 3), idx: new Uint32Array(NI) }, tone = String(args.tone || mod.TONE || '1,1,1').split(',').map(Number);
let v0 = 0, i0 = 0;
for (const q of stage) {
  const m = meshes[q.part], n = m.pos.length / 3, c = Math.cos((q.yaw || 0) * Math.PI / 180), s = Math.sin((q.yaw || 0) * Math.PI / 180), mx = q.mirror ? -1 : 1, [ax, ay, az] = q.at || [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const put = (A, o, X, Y, Z, w) => { const x = X * mx, e = w ? q.s || 1 : 1; A[o] = e * (x * c + Z * s) + w * ax; A[o + 1] = e * Y + w * ay; A[o + 2] = e * (-x * s + Z * c) + w * az; };
    put(all.pos, (v0 + i) * 3, m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2], 1);
    put(all.nrm, (v0 + i) * 3, m.nrm[i * 3], m.nrm[i * 3 + 1], m.nrm[i * 3 + 2], 0);
    const a = 20 + 110 * (0.2 * m.ao[i * 3] + 0.35 * m.ao[i * 3 + 1] + 0.45 * m.ao[i * 3 + 2]) / 255;
    for (let k = 0; k < 3; k++) all.col[(v0 + i) * 3 + k] = a * tone[k];
  }
  for (let i = 0; i < m.idx.length; i += 3) { all.idx[i0 + i] = v0 + m.idx[i]; all.idx[i0 + i + 1] = v0 + m.idx[i + (mx < 0 ? 2 : 1)]; all.idx[i0 + i + 2] = v0 + m.idx[i + (mx < 0 ? 1 : 2)]; }
  v0 += n; i0 += m.idx.length;
}
const list = String(args.view || 'photo').split(',').map((name) => {
  const v = { ...(mod.VIEWS[name] || {}) };
  if (args.cam && name === 'photo') for (const kv of String(args.cam).split(',')) { const [k, x] = kv.split(':'); if (k === 'tx' || k === 'ty' || k === 'tz') { v.target = v.target.slice(); v.target['xyz'.indexOf(k[1])] = Number(x); } else v[k] = Number(x); }
  const [w, h] = v.size || [960, 640];
  return { w, h, img: renderView(all, { width: w, height: h, yaw: v.yaw || 0, pitch: v.pitch || 0, dist: v.dist || 40, span: v.span, target: v.target, ss: 2, spec: v.spec ?? 0.6, sky: v.sky ?? 0.55, fill: v.fill ?? 0.3, key: v.key ?? 1.6, light: v.light || [-0.5, 0.8, 0.5], bg0: v.bg0 || [0.62, 0.7, 0.8], bg1: v.bg1 || [0.8, 0.84, 0.88] }) };
});
const W = Math.max(...list.map((q) => q.w)), H = list.reduce((a, q) => a + q.h + 4, -4), sheet = new Uint8Array(W * H * 3);
let y0 = 0;
for (const q of list) { for (let y = 0; y < q.h; y++) sheet.set(q.img.subarray(y * q.w * 3, (y + 1) * q.w * 3), (y0 + y) * W * 3); y0 += q.h + 4; }
writePNG(resolve(String(args.png)), W, H, sheet);
