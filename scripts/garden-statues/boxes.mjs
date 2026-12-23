#!/usr/bin/env node
/**
 * Where the boxes of a statue lie: its cast seen straight from the front without perspective, the regions of its recipe in green, the boxes of `CLOSE` in red.
 * A box 3 cm beside the eye protects the cheek, and one that cuts a chin leaves a seam in the grain of the triangles.
 *
 *   node scripts/garden-statues/boxes.mjs <name> <cast>.vws <file>.png --at=0.06,1.75,0.14 [--only=lips,nose]        the middle x, y and half the height of the picture, metres
 */
import { readFileSync } from 'node:fs';
import { renderView } from '../horse-tamers/lib/raster.js';
import { writePNG } from '../horse-tamers/lib/png.js';
import { openSculpt } from '../../src/world/landmark/sculptFormat.js';

const args = {}, names = []; for (const a of process.argv.slice(2)) { const m = /^--([^=]+)=(.*)$/.exec(a); if (m) args[m[1]] = m[2]; else names.push(a); }
if (names.length < 3) { console.error('usage: node scripts/garden-statues/boxes.mjs <name> <cast>.vws <file>.png --at=x,y,half'); process.exit(2); }
const [name, from, out] = names, [cx, cy, half] = String(args.at || '0,0.96,1').split(',').map(Number), only = args.only?.split(','), W = 1000, H = 1100, k = H / (2 * half);
const mesh = await openSculpt(readFileSync(from)); mesh.col = new Uint8Array(mesh.pos.length).fill(200);
const pic = renderView(mesh, { yaw: 0, pitch: 0, dist: 60, target: [cx, cy, 0.2], span: half * 2, light: [-0.4, 0.75, 0.7], width: W, height: H, bg0: [0.01, 0.01, 0.01], bg1: [0.01, 0.01, 0.01] });
const dot = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < H) for (let i = 0; i < 3; i++) pic[(y * W + x) * 3 + i] = c[i]; };
const frame = (b, c) => {
  const x0 = W / 2 + (b[0] - cx) * k, x1 = W / 2 + (b[3] - cx) * k, y0 = H / 2 - (b[4] - cy) * k, y1 = H / 2 - (b[1] - cy) * k;
  for (let x = x0; x < x1; x++) { dot(x, y0, c); dot(x, y1, c); }
  for (let y = y0; y < y1; y++) { dot(x0, y, c); dot(x1, y, c); }
};
const recipe = JSON.parse(readFileSync(new URL(`../../src/cities/spb/landmarks/summer-garden/sculpts/${name}.sculpt.json`, import.meta.url), 'utf8')), statue = await import(`./statues/${name}.js`);
for (const r of recipe.regions || []) if (!only || only.includes(r.name)) frame(r.box, [40, 255, 60]);
for (const c of statue.CLOSE || []) frame(c.box, [255, 40, 40]);
writePNG(out, W, H, pic);
