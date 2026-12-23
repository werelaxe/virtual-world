#!/usr/bin/env node
/**
 * A look at the cloth of a statue in ten seconds, while its lines are being drawn: the sheets as they come out of `mantle()`, without casting them, on the
 * body cast once at 6 mm and kept. Nothing is joined or cut (a sheet may stand through the skin), everything else is as in the cast: laps, lips, hems, depth of shade.
 *
 *   node scripts/garden-statues/draft.mjs <name> <file>.png [--views=museum,back] [--sheets=main,sleeve] [--clay=ground,nude] [--height=1000]
 *        --rect=250,520,600,960 --scale=2.6 [--of=1200]     only this part of the photograph, enlarged: pixels of the picture whose height is `--of`
 *        --fresh  cast the body again (after a change of anything but the cloth)   --rays=20  fewer rays for the shade, quicker   --light=-0.4,0.62,0.7
 *
 * The statue exports `sheets(names)`: `{ <name>: what mantle() returned }`, in the frame of `build()`. `--clay` are parts of its `build({ parts })`.
 */
import { startPool } from '../horse-tamers/lib/pool.js';
import { renderView } from '../horse-tamers/lib/raster.js';
import { writePNG } from '../horse-tamers/lib/png.js';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const args = {}, names = []; for (const a of process.argv.slice(2)) { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); if (m) args[m[1]] = m[2] ?? true; else names.push(a); }
if (names.length < 2) { console.error('usage: node scripts/garden-statues/draft.mjs <name> <file>.png [--views=] [--sheets=] [--clay=]'); process.exit(2); }
const url = new URL(`./statues/${names[0]}.js`, import.meta.url).href, mod = await import(url), t0 = Date.now(), meshes = [];
if (args.clay !== 'none') {
  const parts = String(args.clay || 'ground,nude,head').split(','), cell = Number(args.cell || 6), dir = join(tmpdir(), 'garden-clay'), file = join(dir, `${names[0]}-${parts.join('-')}-${cell}.bin`);
  mkdirSync(dir, { recursive: true });
  if (args.fresh || !existsSync(file)) {
    const pool = await startPool(url, 'build', { parts, draft: true }, 2), m = await pool.polygonise({ bounds: mod.BOUNDS, cell: cell / 1000, safety: 1.25, aoRadii: [0.01] }); await pool.close();
    const head = new Uint32Array([m.pos.length, m.idx.length]); writeFileSync(file, Buffer.concat([Buffer.from(head.buffer), Buffer.from(m.pos.buffer, m.pos.byteOffset, m.pos.byteLength), Buffer.from(m.nrm.buffer, m.nrm.byteOffset, m.nrm.byteLength), Buffer.from(m.idx.buffer, m.idx.byteOffset, m.idx.byteLength)]));
  }
  const b = readFileSync(file), u = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), [np, ni] = new Uint32Array(u, 0, 2);
  meshes.push({ pos: new Float32Array(u, 8, np), nrm: new Float32Array(u, 8 + np * 4, np), idx: new Uint32Array(u, 8 + np * 8, ni) });
}
const t1 = Date.now(), list = args.sheets === 'none' ? {} : mod.sheets(args.sheets ? String(args.sheets).split(',') : null), t2 = Date.now();
for (const s of Object.values(list)) {
  const { pos, idx } = s.mesh, n = new Float32Array(pos.length), w = new Float32Array(pos.length), half = 0.0045;
  for (let t = 0; t < idx.length; t += 3) { const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3], u = [0, 1, 2].map((k) => pos[b + k] - pos[a + k]), v = [0, 1, 2].map((k) => pos[c + k] - pos[a + k]), x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const L = Math.max(Math.hypot(...u), Math.hypot(...v), Math.hypot(v[0] - u[0], v[1] - u[1], v[2] - u[2])); for (const q of [a, b, c]) for (let k = 0; k < 3; k++) (L > 0.0085 ? w : n)[q + k] -= x[k]; }
  for (let i = 0; i < n.length; i += 3) if (!n[i] && !n[i + 1] && !n[i + 2]) for (let k = 0; k < 3; k++) n[i + k] = w[i + k];
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
  for (const s of [1, -1]) meshes.push({ pos: pos.map((v, i) => v + n[i] * half * s), nrm: n.map((v) => v * s), idx });
}
let nv = 0, ni = 0; for (const m of meshes) { nv += m.pos.length / 3; ni += m.idx.length; }
const mesh = { pos: new Float32Array(nv * 3), nrm: new Float32Array(nv * 3), idx: new Uint32Array(ni), col: new Uint8Array(nv * 3) }; let v0 = 0, i0 = 0;
for (const m of meshes) { mesh.pos.set(m.pos, v0 * 3); mesh.nrm.set(m.nrm, v0 * 3); for (let i = 0; i < m.idx.length; i++) mesh.idx[i0 + i] = m.idx[i] + v0; v0 += m.pos.length / 3; i0 += m.idx.length; }
// how much of the sky every vertex sees: depth maps from many sides
const S = 700, sky = new Float32Array(nv), sum = new Float32Array(nv), D = Number(args.rays || 40), P = new Float32Array(nv * 3), Z = new Float32Array(S * S);
for (let q = 0; q < D; q++) {
  const y = 1 - 2 * (q + 0.5) / D, r = Math.sqrt(1 - y * y), a = q * 2.399963, L = [r * Math.cos(a), y, r * Math.sin(a)], X = Math.abs(L[1]) > 0.98 ? [1, 0, 0] : (() => { const l = Math.hypot(L[0], L[2]); return [L[2] / l, 0, -L[0] / l]; })(), Y = [L[1] * X[2] - L[2] * X[1], L[2] * X[0] - L[0] * X[2], L[0] * X[1] - L[1] * X[0]], sc = S / 2.3;
  for (let i = 0; i < nv; i++) { const x = mesh.pos[i * 3], yy = mesh.pos[i * 3 + 1] - 0.95, z = mesh.pos[i * 3 + 2]; P[i * 3] = S / 2 + (x * X[0] + yy * X[1] + z * X[2]) * sc; P[i * 3 + 1] = S / 2 + (x * Y[0] + yy * Y[1] + z * Y[2]) * sc; P[i * 3 + 2] = 5 - (x * L[0] + yy * L[1] + z * L[2]); }
  Z.fill(1e9);
  for (let t = 0; t < ni; t += 3) { const a = mesh.idx[t] * 3, b = mesh.idx[t + 1] * 3, c = mesh.idx[t + 2] * 3, ax = P[a], ay = P[a + 1], bx = P[b], by = P[b + 1], cx = P[c], cy = P[c + 1], ar = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (Math.abs(ar) < 1e-9) continue; const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(S - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(S - 1, Math.floor(Math.max(ay, by, cy) - 0.5)); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const u = ((x + 0.5 - ax) * (cy - ay) - (y + 0.5 - ay) * (cx - ax)) / ar, v = ((bx - ax) * (y + 0.5 - ay) - (by - ay) * (x + 0.5 - ax)) / ar; if (u < 0 || v < 0 || u + v > 1) continue; const z = P[a + 2] + u * (P[b + 2] - P[a + 2]) + v * (P[c + 2] - P[a + 2]); if (z < Z[y * S + x]) Z[y * S + x] = z; } }
  for (let i = 0; i < nv; i++) { const w = mesh.nrm[i * 3] * L[0] + mesh.nrm[i * 3 + 1] * L[1] + mesh.nrm[i * 3 + 2] * L[2]; if (w <= 0) continue; sum[i] += w; const x = Math.floor(P[i * 3] + mesh.nrm[i * 3] * 0), yy = Math.floor(P[i * 3 + 1]); if (x < 0 || yy < 0 || x >= S || yy >= S || P[i * 3 + 2] <= Z[yy * S + x] + 0.0035 + 0.004 * (1 - w)) sky[i] += w; }
}
const srgb = (x) => Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055));
for (let i = 0; i < nv; i++) { const s = 0.1 + 0.9 * (sum[i] ? sky[i] / sum[i] : 0) ** 1.1; mesh.col[i * 3] = mesh.col[i * 3 + 1] = mesh.col[i * 3 + 2] = srgb(0.86 * s); }
const rect = args.rect && String(args.rect).split(',').map(Number), scale = Number(args.scale || 2.5), h = rect ? Math.round(Number(args.of || 1200) * scale) : Number(args.height || 1200), views = String(args.views || 'museum').split(',').map((n) => { const v = mod.VIEWS[n], w = Math.round(h * v.aspect); return [w, renderView(mesh, { ...v, width: w, height: h, bg0: [0, 0, 0.004], bg1: [0, 0, 0.004], light: args.light ? args.light.split(',').map(Number) : [-0.4, 0.62, 0.7], sky: 0.42, fill: 0.2, key: 0.8 })]; });
const total = views.reduce((s, [w]) => s + w + 4, -4), sheet = new Uint8Array(total * h * 3).fill(20); let x = 0;
for (const [w, img] of views) { for (let y = 0; y < h; y++) sheet.set(img.subarray(y * w * 3, (y + 1) * w * 3), (y * total + x) * 3); x += w + 4; }
if (rect) {
  const [x0, y0, x1, y1] = rect.map((v) => Math.round(v * scale)), w = x1 - x0, cut = new Uint8Array(w * (y1 - y0) * 3);
  for (let y = y0; y < y1; y++) cut.set(sheet.subarray((y * total + x0) * 3, (y * total + x1) * 3), (y - y0) * w * 3);
  writePNG(resolve(names[1]), w, y1 - y0, cut);
} else writePNG(resolve(names[1]), total, h, sheet);
console.log(`${nv} v ${ni / 3} t; clay ${((t1 - t0) / 1000).toFixed(1)} s, sheets ${((t2 - t1) / 1000).toFixed(1)} s, all ${((Date.now() - t0) / 1000).toFixed(1)} s`);
