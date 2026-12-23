#!/usr/bin/env node
/**
 * Look at a relief of the pedestal while it is made, lit from above on the left like the photographs.
 *
 *   node scripts/palace-column/look.mjs <arch|west|east|palace> --png=<file> [--cell=0.008] [--box=x0,y0,x1,y1]
 */
import { resolve } from 'node:path';
import { writePNG } from '../horse-tamers/lib/png.js';
import { make } from './make.js';

const args = {}, names = [];
for (const a of process.argv.slice(2)) { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); if (m) args[m[1]] = m[2] ?? true; else names.push(a); }
const t0 = Date.now(), B = await make(names[0] || 'arch', Number(args.cell || 0.008)), { nx, ny, z: Z, c } = B, [x0, y0, x1, y1] = (args.box ? args.box.split(',').map(Number) : [-B.w / 2, 0, B.w / 2, B.h]);
const i0 = Math.max(0, Math.round((x0 + B.w / 2) / c)), i1 = Math.min(nx - 1, Math.round((x1 + B.w / 2) / c)), j0 = Math.round(y0 / c), j1 = Math.min(ny - 1, Math.round(y1 / c)), W = i1 - i0 + 1, H = j1 - j0 + 1, rgb = new Uint8Array(W * H * 3);
const at = (i, j) => Z[Math.min(ny - 1, Math.max(0, j)) * nx + Math.min(nx - 1, Math.max(0, i))];
const l = [-0.35, 0.75, 0.56], hl = [-0.2, 0.42, 0.885];
for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
  const gx = (at(i + 1, j) - at(i - 1, j)) / (2 * c), gy = (at(i, j + 1) - at(i, j - 1)) / (2 * c), n = Math.hypot(gx, gy, 1), N = [-gx / n, -gy / n, 1 / n], h = at(i, j);
  let occ = 0, m = 0;
  for (const r of [2, 4, 8, 14]) for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.2832, q = at(Math.round(i + Math.cos(a) * r), Math.round(j + Math.sin(a) * r)) - h; occ += Math.max(0, Math.min(1, q / (r * c * 1.2))); m++; }
  // the shadow of what stands above on the left
  let sh = 1; for (let s = 1; s < 26; s++) { const q = at(Math.round(i + (l[0] / l[1]) * s * 1.3), Math.round(j + s * 1.3)) - h - (s * 1.3 * c * l[2]) / l[1]; if (q > 0) sh = Math.min(sh, Math.max(0, 1 - q / 0.012)); }
  const ao = Math.max(0.12, 1 - (1.25 * occ) / m), d = Math.max(0, N[0] * l[0] + N[1] * l[1] + N[2] * l[2]) * (0.25 + 0.75 * sh), sp = Math.max(0, N[0] * hl[0] + N[1] * hl[1] + N[2] * hl[2]) ** 24 * sh;
  const v = ao * (0.2 + 0.1 * N[1]) + 0.5 * d * (0.5 + 0.5 * ao) + 0.32 * sp, o = ((j1 - j) * W + i - i0) * 3;
  rgb[o] = Math.min(255, 255 * v * 1.02); rgb[o + 1] = Math.min(255, 250 * v); rgb[o + 2] = Math.min(255, 238 * v);
}
writePNG(resolve(String(args.png)), W, H, rgb);
let top = 0; for (const v of Z) if (v > top) top = v;
console.log(`${names[0]}: ${nx} x ${ny}, highest ${top.toFixed(3)} m, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
