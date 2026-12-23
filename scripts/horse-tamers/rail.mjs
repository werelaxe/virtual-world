#!/usr/bin/env node
/**
 * Cast the two figures of the railing of Anichkov Bridge and write them as text into the module the railing draws them from.
 *
 *   node scripts/horse-tamers/rail.mjs [--cell=0.005] [--threads=3] [--cache=<folder>]
 *
 * A figure is a high relief, the same on both sides: only the half towards the viewer is kept (z >= 0), thinned to `close`
 * (a walker leans on the rail) and `light` triangles; `close` gets its scales on top, one by one. Metres of the iron: x from the middle of the window, y from the
 * sill of it, z towards the viewer. The same clay gives the same bytes.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { MeshoptSimplifier as simplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { decodeSculpt, encodeSculpt } from '../../src/world/landmark/sculptFormat.js';
import { startPool } from './lib/pool.js';
import { K, V, scales } from './lib/cast.js';

const args = {};
for (const a of process.argv.slice(2)) { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); if (m) args[m[1]] = m[2] ?? true; }
const OUT = resolve('src/world/embankments/anichkovRail.mesh.js');
/** Metres of the iron a pixel of the photographs; the figures are flattened a little, as they stand in a frame 7 cm thick. */
const PIXEL = 0.0034, DEEP = 0.85;
const FIGURES = {
  seahorse: { close: 2000, light: 560, head: [172, 90, 228, 132], face: 520, faceLight: 130 },
  mermaid: { close: 2500, light: 640, head: [184, 90, 216, 128], face: 800, faceLight: 130 },
};

async function dense(name) {
  const file = args.cache ? join(resolve(args.cache), `rail-${name}.vws`) : null;
  if (file && existsSync(file) && !args.fresh) return decodeSculpt(readFileSync(file));
  const url = new URL(`./groups/rail-${name}.js`, import.meta.url).href, field = (await import(url)).build();
  const pool = await startPool(url, 'build', {}, Number(args.threads || 3)), cell = Number(args.cell || 0.005), b = field.b;
  const mesh = await pool.polygonise({ bounds: [b[0] - 0.02, b[1] - 0.02, -cell * 6, b[3] + 0.02, b[4] + 0.02, b[5] + 0.02], cell });
  await pool.close();
  const s = PIXEL / K, map = new Int32Array(mesh.pos.length / 3).fill(-1), pos = [], nrm = [], idx = [];
  for (let i = 0; i < mesh.idx.length; i += 3) {
    const t = [mesh.idx[i], mesh.idx[i + 1], mesh.idx[i + 2]];
    // what lies behind the middle plane is the mirror's; the triangles that cross it end on it
    if (Math.max(...t.map((v) => mesh.pos[v * 3 + 2])) < cell * 0.1) continue;
    for (const v of t) {
      if (map[v] < 0) {
        map[v] = pos.length / 3;
        const n = [mesh.nrm[v * 3], mesh.nrm[v * 3 + 1], mesh.nrm[v * 3 + 2] / DEEP], l = Math.hypot(...n) || 1;
        pos.push(mesh.pos[v * 3] * s, mesh.pos[v * 3 + 1] * s, Math.max(0, mesh.pos[v * 3 + 2]) * s * DEEP);
        nrm.push(n[0] / l, n[1] / l, n[2] / l);
      }
      idx.push(map[v]);
    }
  }
  const bytes = encodeSculpt({ pos, nrm, cav: new Float32Array(pos.length / 3), idx });
  if (file) writeFileSync(file, bytes);
  return decodeSculpt(bytes);
}

/** The normal of every kept vertex averaged over the dense surface round it: what is smaller than a triangle turns into its mean tone. */
function calm(out, mesh, radius) {
  const cells = new Map(), key = (x, y, z) => `${Math.floor(x / radius)},${Math.floor(y / radius)},${Math.floor(z / radius)}`, n = mesh.pos.length / 3;
  for (let v = 0; v < n; v++) { const k = key(mesh.pos[v * 3], mesh.pos[v * 3 + 1], mesh.pos[v * 3 + 2]); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(v); }
  for (let v = 0; v < out.pos.length; v += 3) {
    const p = out.pos.slice(v, v + 3), own = out.nrm.slice(v, v + 3), sum = [0, 0, 0];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) for (const q of cells.get(key(p[0] + i * radius, p[1] + j * radius, p[2] + k * radius)) || []) {
      const m = [mesh.nrm[q * 3], mesh.nrm[q * 3 + 1], mesh.nrm[q * 3 + 2]], d = Math.hypot(mesh.pos[q * 3] - p[0], mesh.pos[q * 3 + 1] - p[1], mesh.pos[q * 3 + 2] - p[2]);
      if (d < radius && m[0] * own[0] + m[1] * own[1] + m[2] * own[2] > -0.2) for (let c = 0; c < 3; c++) sum[c] += m[c] * (1 - d / radius);
    }
    const l = Math.hypot(...sum);
    if (l > 1e-6) for (let c = 0; c < 3; c++) out.nrm[v + c] = sum[c] / l;
  }
}

/** Thin a mesh to `target` triangles; inside `head` (a box in pixels) `face` of them stay. Border vertices end on the middle plane. */
function thin(mesh, target, o, light) {
  const pos = new Float32Array(mesh.pos), nrm = new Float32Array(mesh.nrm), n = pos.length / 3;
  const step = (list, count, lock) => simplifier.simplifyWithAttributes(list, pos, 3, nrm, 3, [0.0025, 0.0025, 0.0025], lock, Math.round(count) * 3, 0.2, [])[0];
  let idx = new Uint32Array(mesh.idx);
  {
    const [x0, y0, x1, y1] = o.head, inside = (v) => { const x = pos[v * 3] / PIXEL + 251, y = 206 - pos[v * 3 + 1] / PIXEL; return x > x0 && x < x1 && y > y0 && y < y1; };
    const rest = new Uint8Array(n), own = new Uint8Array(n);
    for (let v = 0; v < n; v++) { own[v] = inside(v) ? 1 : 0; rest[v] = 1 - own[v]; }
    const count = (list) => { let c = 0; for (let i = 0; i < list.length; i += 3) if (own[list[i]]) c++; return c; };
    idx = step(idx, idx.length / 3 - count(idx) + (light ? o.faceLight : o.face), rest);
    idx = step(idx, target * 1.2, own);
    // the last fifth goes anywhere, so that no seam stays at the edge of the box
    idx = step(idx, target, new Uint8Array(n));
  }
  const map = new Int32Array(n).fill(-1), out = { pos: [], nrm: [], cav: [], idx: [] }, edges = new Map();
  for (const v of idx) {
    if (map[v] < 0) { map[v] = out.pos.length / 3; for (let c = 0; c < 3; c++) { out.pos.push(pos[v * 3 + c]); out.nrm.push(nrm[v * 3 + c]); } out.cav.push(0); }
    out.idx.push(map[v]);
  }
  for (let i = 0; i < out.idx.length; i += 3) for (let c = 0; c < 3; c++) { const a = out.idx[i + c], b = out.idx[i + (c + 1) % 3], k = a < b ? `${a}_${b}` : `${b}_${a}`; edges.set(k, (edges.get(k) || 0) + 1); }
  for (const [k, c] of edges) if (c === 1) for (const v of k.split('_')) out.pos[v * 3 + 2] = 0;
  calm(out, mesh, light ? 0.014 : 0.006);
  // a triangle folded over at the edge of a fin gets corners of its own, which look the way it does
  for (let i = 0; i < out.idx.length; i += 3) {
    const t = out.idx.slice(i, i + 3), q = t.map((v) => out.pos.slice(v * 3, v * 3 + 3)), g = V.cross(V.sub(q[1], q[0]), V.sub(q[2], q[0])), l = V.len(g);
    if (l < 1e-12 || [0, 1, 2].reduce((d, c) => d + g[c] * (out.nrm[t[0] * 3 + c] + out.nrm[t[1] * 3 + c] + out.nrm[t[2] * 3 + c]), 0) > 0.3 * l) continue;
    q.forEach((p, k) => { out.idx[i + k] = out.pos.length / 3; out.pos.push(...p); out.nrm.push(...V.mul(g, 1 / l)); out.cav.push(0); });
  }
  return out;
}

/** The vertices in the order the triangles first use them (the format asks for it); unused ones go. */
function ordered(m) {
  const map = new Map(), out = { pos: [], nrm: [], cav: [], idx: [] };
  for (const v of m.idx) {
    if (!map.has(v)) { map.set(v, map.size); for (let c = 0; c < 3; c++) { out.pos.push(m.pos[v * 3 + c]); out.nrm.push(m.nrm[v * 3 + c]); } out.cav.push(0); }
    out.idx.push(map.get(v));
  }
  return out;
}

await simplifier.ready;
let text = `/**\n * The cast figures of the railing of Anichkov Bridge (the half towards the viewer), written by scripts/horse-tamers/rail.mjs:\n * two levels of each in the format of src/world/landmark/sculptFormat.js.\n */\n`;
for (const [name, o] of Object.entries(FIGURES)) {
  const mesh = await dense(name), line = [`${name}: ${mesh.idx.length / 3} triangles`];
  for (const level of ['close', 'light']) {
    const m = thin(mesh, o[level], o, level === 'light');
    if (level === 'close') {
      const clay = (await import(new URL(`./groups/rail-${name}.js`, import.meta.url).href)).build(), s = PIXEL / K;
      for (const lay of clay.tails) {
        const q = scales(lay, clay), from = m.pos.length / 3;
        for (let i = 0; i < q.pos.length; i += 3) {
          m.pos.push(q.pos[i] * s, q.pos[i + 1] * s, q.pos[i + 2] * s * DEEP);
          const l = Math.hypot(q.nrm[i], q.nrm[i + 1], q.nrm[i + 2] / DEEP);
          m.nrm.push(q.nrm[i] / l, q.nrm[i + 1] / l, q.nrm[i + 2] / DEEP / l);
          m.cav.push(0);
        }
        for (const v of q.idx) m.idx.push(from + v);
      }
    }
    const bytes = encodeSculpt(ordered(m));
    line.push(`${level} ${m.idx.length / 3} triangles, ${(bytes.length / 1024).toFixed(1)} KB`);
    text += `export const ${name}_${level} = '${Buffer.from(bytes).toString('base64')}';\n`;
  }
  console.log(line.join('; '));
}
writeFileSync(OUT, text);
console.log(OUT, (text.length / 1024).toFixed(0), 'KB');
