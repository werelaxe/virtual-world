#!/usr/bin/env node
/**
 * Bake the reliefs of the pedestal of the Alexander Column: the board of `panels/<name>.js` becomes a mesh, and
 * scripts/pack-statue.mjs makes the levels the city draws in src/cities/spb/landmarks/alexander-column/.
 *
 *   node scripts/palace-column/bake.mjs [arch west east palace eye] [--cell=0.006] [--work=<dir for the dense mesh and the rays>]
 *
 * Frame of a relief: x along the panel from its middle, y up from its lower edge, z = 0 the ground of the panel, + out of the wall.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { encodeSculpt } from '../../src/world/landmark/sculptFormat.js';
import { make, PANEL } from './make.js';

const args = {}, names = [];
for (const a of process.argv.slice(2)) { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); if (m) args[m[1]] = m[2] ?? true; else names.push(a); }
const OUT = 'src/cities/spb/landmarks/alexander-column', WORK = resolve(String(args.work || '.shots/palace-column'));
const TITLES = { arch: 'Победа и Мир', west: 'Правосудие и Милосердие', east: 'Мудрость и Изобилие', palace: 'Висла и Неман', eye: 'Всевидящее око в дубовом венке' };
/** What keeps its triangles: heads and hands. */
const FINE = {
  arch: [['head-l', -2.05, 2.45, -1.55, 2.95], ['head-r', 1.62, 2.45, 2.1, 2.98], ['hands-l', -1.62, 1.45, -1.3, 1.72], ['hands-r', 0.75, 2.72, 1.05, 2.96]],
  east: [['head-l', -2.1, 2.48, -1.62, 3.0], ['head-r', 1.62, 2.45, 2.14, 3.08], ['skin', 0.2, 1.8, 0.62, 2.4], ['ram', -1.6, 0.02, -1.0, 0.5]],
  west: [['head-l', -2.08, 2.48, -1.6, 2.98], ['head-r', 1.62, 2.48, 2.1, 2.98], ['lion', -0.25, 0.55, 0.45, 1.05], ['mask', 0.58, 2.06, 0.9, 2.42]],
  palace: [['head-a', -1.7, 2.45, -1.28, 2.9], ['head-b', 1.28, 2.45, 1.7, 2.9], ['head-c', -2.4, 1.2, -1.85, 1.66], ['head-d', 1.85, 1.2, 2.4, 1.66]],
  eye: [['eye', -0.32, 0.1, 0.32, 0.74]],
};

mkdirSync(WORK, { recursive: true }); mkdirSync(OUT, { recursive: true });
for (const name of names.length ? names : Object.keys(TITLES)) {
  const t0 = Date.now(), B = await make(name, Number(args.cell || 0.006)), { nx, ny, z: Z, c } = B, at = (i, j) => Z[Math.min(ny - 1, Math.max(0, j)) * nx + Math.min(nx - 1, Math.max(0, i))];
  const map = new Int32Array(nx * ny).fill(-1), pos = [], nrm = [], idx = [];
  const gone = (i, j) => B.cut && at(i, j) + at(i + 1, j) + at(i, j + 1) + at(i + 1, j + 1) < 0.02;
  const use = (i, j) => {
    const q = j * nx + i;
    if (map[q] < 0) { map[q] = pos.length / 3; pos.push(i * c - B.w / 2, j * c, Z[q]); const gx = (at(i + 1, j) - at(i - 1, j)) / (2 * c), gy = (at(i, j + 1) - at(i, j - 1)) / (2 * c), l = Math.hypot(gx, gy, 1); nrm.push(-gx / l, -gy / l, 1 / l); }
    idx.push(map[q]);
  };
  // each square is cut along the diagonal that bends less
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    if (gone(i, j)) continue;
    if (Math.abs(at(i, j) - at(i + 1, j + 1)) <= Math.abs(at(i + 1, j) - at(i, j + 1))) { use(i, j); use(i + 1, j); use(i + 1, j + 1); use(i, j); use(i + 1, j + 1); use(i, j + 1); } else { use(i, j); use(i + 1, j); use(i, j + 1); use(i + 1, j); use(i + 1, j + 1); use(i, j + 1); }
  }
  let top = 0, low = 9; for (let i = 1; i < pos.length; i += 3) { top = Math.max(top, pos[i]); low = Math.min(low, pos[i]); }
  if (B.cut) for (let i = 1; i < pos.length; i += 3) pos[i] -= low;
  const file = `column-${name}`, dense = `${WORK}/${file}.dense.vws`;
  writeFileSync(dense, gzipSync(encodeSculpt({ pos, nrm, cav: new Float32Array(pos.length / 3), idx }), { level: 3 }));
  const recipe = {
    name: file, title: `Александровская колонна, рельеф «${TITLES[name]}»`, source: `scripts/palace-column/panels/${name}.js (node scripts/palace-column/bake.mjs ${name})`, height: Math.round((B.cut ? top - low : PANEL.h) * 1000) / 1000, floor: 0, bounce: 0.3,
    regions: FINE[name].map(([n, x0, y0, x1, y1]) => ({ name: n, box: [x0, y0, -0.1, x1, y1, 0.6], tris: B.cut ? { near: 4500, lite: 2000 } : { near: 3200, lite: 1400, mid: 150 } })),
    levels: B.cut ? { near: 12000, lite: 5000, mid: 700, far: 60 } : { near: 57000, lite: 24000, mid: 3000, far: 80 },
  };
  writeFileSync(`${OUT}/${file}.sculpt.json`, `${JSON.stringify(recipe, null, 2)}\n`);
  console.log(`${file}: ${pos.length / 3} vertices, ${idx.length / 3} triangles, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  const r = spawnSync(process.execPath, ['scripts/pack-statue.mjs', `${OUT}/${file}.sculpt.json`, `--source=${dense}`, `--cache=${WORK}/${file}.rays`], { stdio: 'inherit' });
  if (r.status) process.exit(r.status);
  console.log(`  ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
