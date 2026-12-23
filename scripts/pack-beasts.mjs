#!/usr/bin/env node
/**
 * Bake the carved beasts (lions, sphinxes, griffins): scripts/beasts/recipes.js pressed in clay, skinned finely, and
 * thinned to the levels the city draws by scripts/pack-statue.mjs.
 *
 *   node scripts/pack-beasts.mjs [name ...] [--cell=0.0055] [--tmp=<dir>] [--dry]
 *
 * Writes `<name>.near|lite|mid.vws`, `<name>.far.js` and `<name>.sculpt.json` into src/cities/spb/landmarks/beasts/,
 * and the key points of the beast (the mouth for a chain, the crown for a lamp) into `keys.js` there. The same recipes
 * give the same bytes. A beast takes two to five minutes.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { MeshoptSimplifier as simplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { Clay } from './beasts/clay.js';
import { RECIPES } from './beasts/recipes.js';
import { encodeSculpt } from '../src/world/landmark/sculptFormat.js';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(here, '../src/cities/spb/landmarks/beasts');
/** Triangles of the mesh that goes to pack-statue.mjs. */
const DENSE = 260000;

const args = {}, names = [];
for (const a of process.argv.slice(2)) {
  const m = /^--([^=]+)(?:=(.*))?$/.exec(a);
  if (m) args[m[1]] = m[2] ?? true;
  else names.push(a);
}
const tmp = resolve(typeof args.tmp === 'string' ? args.tmp : join(tmpdir(), 'beasts'));
mkdirSync(tmp, { recursive: true });
mkdirSync(OUT, { recursive: true });

/**
 * The skin of a clay, thinned where it is even to `DENSE` triangles (what the rays of pack-statue.mjs can bear), with
 * its vertices in the order the triangles first use them (what the file format wants).
 */
function skinOf(C, u, cell, face, dense = DENSE) {
  const b = C.bounds();
  const pad = 2 * cell;
  const c = b.lo.map((v, i) => (v + b.hi[i]) / 2), half = b.lo.map((v, i) => (b.hi[i] - v) / 2 + pad);
  const sk = C.skin([...(face ? [face] : []), { c, half, cell }], { ao: [0.03 * u, 0.08 * u, 0.17 * u] });
  const n = sk.cav.length, map = new Int32Array(n).fill(-1);
  const pos = [], nrm = [], cav = [];
  const less = sk.idx.length > dense * 3 ? simplifier.simplifyWithAttributes(sk.idx, sk.pos, 3, sk.nrm, 3, [0.004 * u, 0.004 * u, 0.004 * u], null, dense * 3, 1)[0] : sk.idx;
  // counter-clockwise from outside
  let turn = 0;
  for (let i = 0; i < less.length; i += 3) {
    const [p, q, r] = [less[i] * 3, less[i + 1] * 3, less[i + 2] * 3], P = sk.pos, N = sk.nrm;
    const e = [P[q] - P[p], P[q + 1] - P[p + 1], P[q + 2] - P[p + 2]], f = [P[r] - P[p], P[r + 1] - P[p + 1], P[r + 2] - P[p + 2]];
    turn += Math.sign((e[1] * f[2] - e[2] * f[1]) * N[p] + (e[2] * f[0] - e[0] * f[2]) * N[p + 1] + (e[0] * f[1] - e[1] * f[0]) * N[p + 2]);
  }
  if (turn < 0) {
    for (let i = 0; i < less.length; i += 3) [less[i + 1], less[i + 2]] = [less[i + 2], less[i + 1]];
  }
  const idx = Uint32Array.from(less, (v) => {
    if (map[v] < 0) {
      map[v] = cav.length;
      for (let k = 0; k < 3; k++) {
        pos.push(sk.pos[v * 3 + k]);
        nrm.push(sk.nrm[v * 3 + k]);
      }
      cav.push(sk.cav[v]);
    }
    return map[v];
  });
  return { pos, nrm, cav, idx };
}

const round = (p) => p.map((v) => Math.round(v * 1e4) / 1e4);

async function bake(name) {
  const R = RECIPES[name];
  if (!R) throw new Error(`no such beast: ${name} (${Object.keys(RECIPES).join(', ')})`);
  const t0 = performance.now();
  const parts = [{ id: name, press: R.press, levels: R.levels, face: R.face, regions: R.regions, smooth: R.smooth }, ...Object.entries(R.more || {}).map(([k, p]) => ({ id: `${name}-${k}`, ...p }))];
  let first = null;
  for (const part of parts) {
    const C = new Clay();
    const made = part.press(C, first);
    first = first || made;
    const u = first.u;
    const cell = Number(args.cell || part.cell || R.cell || 0.0055) * u;
    const fc = args.cell ? 0 : (part.faceCell || (part === parts[0] && R.faceCell) || 0) * u;
    const face = fc && made.H ? { c: made.H.C, half: [1.35, 1.35, 1.6].map((v) => v * made.H.hs), cell: fc } : null;
    const mesh = skinOf(C, u, cell, face, part.dense || R.dense);
    let top = -Infinity, bottom = Infinity;
    for (let i = 1; i < mesh.pos.length; i += 3) {
      top = Math.max(top, mesh.pos[i]);
      bottom = Math.min(bottom, mesh.pos[i]);
    }
    console.log(`${part.id}: ${C.list.length} masses, ${mesh.idx.length / 3} triangles, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
    const dense = join(tmp, `${part.id}.vws`);
    writeFileSync(dense, encodeSculpt({ ...mesh, step: 0.00005 }));
    const regions = [];
    if (part.face && made.H) {
      const { C: h, hs } = made.H, r = part.faceBox || [1.7, 1.8, 1.6, 1.7, 1.6, 2.2];
      regions.push({ name: 'head', box: round([h[0] - r[0] * hs, h[1] - r[1] * hs, h[2] - r[2] * hs, h[0] + r[3] * hs, h[1] + r[4] * hs, h[2] + r[5] * hs]), tris: part.face });
    }
    // more regions of the recipe, their boxes in units of the beast; they take what the head leaves
    for (const q of part.regions || []) regions.push({ name: q.name, box: round(q.box.map((v) => v * u)), tris: q.tris });
    const recipe = { name: part.id, title: R.title, source: `scripts/beasts/recipes.js (node scripts/pack-beasts.mjs ${name})`, height: Math.round(top * 1000) / 1000, floor: part.floor ?? R.floor ?? 0, regions, levels: part.levels, ...(part.smooth ? { smooth: true } : {}) };
    const file = join(args.dry ? tmp : OUT, `${part.id}.sculpt.json`);
    writeFileSync(file, `${JSON.stringify(recipe, null, 2)}\n`);
    const r = spawnSync(process.execPath, [join(here, 'pack-statue.mjs'), file, `--source=${dense}`, `--cache=${dense}.rays`], { stdio: 'inherit' });
    if (r.status) throw new Error(`pack-statue failed for ${part.id}`);
  }
  // the key points, for the model that hangs a chain on the beast
  const k = first.kp || {}, keys = { u: Math.round(first.u * 1e4) / 1e4 };
  for (const q of ['mouth', 'nose', 'crown', 'chin', 'brow']) if (k[q]) keys[q] = round(k[q]);
  if (k.mouthSide) keys.mouthSide = round(k.mouthSide(1));
  Object.assign(keys, first.keys || {});
  const at = join(args.dry ? tmp : OUT, 'keys.js');
  const all = existsSync(at) ? { ...(await import(`${pathToFileURL(at)}?${Date.now()}`)).KEYS } : {};
  all[name] = keys;
  const text = Object.keys(all).sort().map((n) => `  '${n}': ${JSON.stringify(all[n]).replace(/"([a-zA-Z]+)":/g, ' $1: ').replace(/,/g, ', ').replace(/ {2,}/g, ' ').replace('{ ', '{ ').replace(/}$/, ' }')},`).join('\n');
  writeFileSync(at, `/** Key points of the carved beasts in their own frames, metres (written by scripts/pack-beasts.mjs). */\nexport const KEYS = Object.freeze({\n${text}\n});\n`);
  console.log(`${name}: done in ${((performance.now() - t0) / 1000).toFixed(0)} s`);
}

await simplifier.ready;
for (const name of names.length ? names : Object.keys(RECIPES)) await bake(name);
