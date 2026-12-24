#!/usr/bin/env node
/**
 * A bust beside its photograph, without a browser (lib/head, lib/bust.js; guide: src/world/landmark/README.md 11.6).
 *
 *   node scripts/garden-statues/bust.mjs <name> --head [--level=3] [--views=photo,photo1,0,40,90] [--marks]     the skin of the head alone, in seconds: is the face right?
 *   node scripts/garden-statues/bust.mjs <name> --cell=2 [--box=x0,y0,z0,x1,y1,z1] [--views=...] [--threads=2]   the clay of all of it, cast coarse (--save=file.vws keeps it)
 *   node scripts/garden-statues/bust.mjs <name> --final=<file.vws> [--cell=2.6] [--threads=2]                    the cast for the packer: fine above FINE, finer round eyes, lips and nose; prints its height
 *   node scripts/garden-statues/bust.mjs <name> --recipe                                                          writes sculpts/<name>.sculpt.json: title and shares from RECIPE of the module, the boxes from the head itself
 *   node scripts/garden-statues/bust.mjs <name> --from=file.vws ...                                              a cast, or one level of the packed statue (--foot=<file.vws>: with its foot pressed flat, as --final does)
 *   node scripts/garden-statues/bust.mjs <name> --mark=x0,y0,x1,y1 [--photo=0] [--zoom=3] [--clean]              an enlargement with a grid of 50 pixels to read marks off (the marks made so far as dots); `zoom: [x0, y0, 3]` in the photo turns them back
 * Views: `photo`, `photo1` (the photograph and ours through its camera), or `yaw/pitch/span/x/y/z` (0 = in front, 90 = at the figure's left hand).
 * --light=even|side|noon --size=620 --crop=x0,y0,x1,y1 (pixels of the photograph) --out=file.png (default .shots/busts/<name>.png)
 * Prints how far the outline of the head misses the one drawn on the photograph.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { encodeSculpt, openSculpt } from '../../src/world/landmark/sculptFormat.js';
import { writePNG } from '../horse-tamers/lib/png.js';
import { startPool } from '../horse-tamers/lib/pool.js';
import { castSplit, closer } from './lib/cast.js';
import { person } from './lib/head/person.js';
import { bareLens, closeBoxes } from './lib/head/index.js';
import { join, strip } from './lib/head/tools.js';
import { LIGHTS, shoot, through, turned } from './lib/head/studio.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), REFS = `${ROOT}/.shots/w3h-refs/summer-garden`, args = {}, names = [];
for (const a of process.argv.slice(2)) { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); if (m) args[m[1]] = m[2] ?? true; else names.push(a); }
if (!names.length) { console.error('usage: node scripts/garden-statues/bust.mjs <name> --head | --cell=2 | --from=<vws> | --mark=x0,y0,x1,y1'); process.exit(2); }
const url = (names[0].includes('/') ? pathToFileURL(resolve(names[0])) : new URL(`./statues/${names[0]}.js`, import.meta.url)).href, id = names[0].replace(/^.*\/|\.js$/g, ''), mod = await import(url), P = mod.PERSON, H = Number(args.size || 620), t0 = Date.now(), nums = (s) => String(s).split(',').map(Number);
const out = resolve(args.out || `${ROOT}/.shots/busts/${id}.png`); mkdirSync(dirname(out), { recursive: true });

/** A piece of a photograph as pixels. */
function piece(file, [x0, y0, x1, y1], h, dots = [], grid = 0) {
  const W = Math.round((x1 - x0) / (y1 - y0) * h), raw = execFileSync(`${ROOT}/.venv/bin/python`, ['-I', '-c', `
import sys,json
from PIL import Image,ImageDraw
b=[float(v) for v in sys.argv[2:6]]; W,H=int(sys.argv[6]),int(sys.argv[7])
im=Image.open(sys.argv[1]).convert('RGB').transform((W,H),Image.EXTENT,tuple(b),Image.BICUBIC); d=ImageDraw.Draw(im)
for x,y in json.loads(sys.argv[8]):
  x=(x-b[0])*W/(b[2]-b[0]); y=(y-b[1])*H/(b[3]-b[1]); d.ellipse((x-1.5,y-1.5,x+1.5,y+1.5),fill=(255,40,40))
g=int(sys.argv[9])
for v in range(g,max(W,H),g) if g else []:
  c=(90,200,255) if v%(2*g)==0 else (60,110,150)
  for x in range(0,W,8): d.point((x,v),fill=c); d.point((v,x),fill=c)
  if v%(2*g)==0:
    d.text((2,v-5),str(v),fill=(255,220,60)); d.text((v-8,1),str(v),fill=(255,220,60))
sys.stdout.buffer.write(im.tobytes())`, `${REFS}/${file}`, x0, y0, x1, y1, W, h, JSON.stringify(dots), grid].map(String), { maxBuffer: 1 << 28 });
  return { W, H: h, rgb: new Uint8Array(raw) };
}
const photos = P.photos, bare = (k, p) => { const z = photos[k].zoom || [0, 0, 1]; return [p[0] / z[2] + z[0], p[1] / z[2] + z[1]]; };
if (args.mark) { const k = Number(args.photo || 0), b = nums(args.mark), z = Number(args.zoom || 3), p = piece(photos[k].file, b, Math.round((b[3] - b[1]) * z), args.clean ? [] : [...Object.values(photos[k].marks || {}), ...Object.values(photos[k].lines || {}).flat()].map((q) => bare(k, q)), Number(args.grid ?? 50)); writePNG(out, p.W, p.H, p.rgb); console.log(`${out}: zoom: [${b[0]}, ${b[1]}, ${z}]`); process.exit(0); }

if (args.recipe) {
  const { regions } = await import('./lib/head/index.js'), a = mod.build(), { title, floor, regions: q = {}, levels = {} } = mod.RECIPE, r = regions(a.head.o, a.head.to, q), file = `${ROOT}/src/cities/spb/landmarks/summer-garden/sculpts/${id}.sculpt.json`, height = Number(args.height || (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).height : 0));
  if (!height) throw new Error('--height=<metres of the cast> the first time');
  // a little under the budget of a bust (32 000, 14 000, 4 500): the packer ends some triangles over what it is asked for when many regions are full
  writeFileSync(file, `${JSON.stringify({ name: id, title, source: `Clay in code, made for this project: scripts/garden-statues/statues/${id}.js. node scripts/garden-statues/bust.mjs ${id} --final=${id}.vws, then node scripts/pack-statue.mjs <this file> --source=${id}.vws`, height, floor, folds: 1, even: true, fine: r.fine, crisp: 0.06, regions: r.regions, levels: { near: 31980, lite: 13960, mid: 4490, far: 160, ...levels } }, null, 2).replace(/\[\s+(-?[\d.]+,\s+)+-?[\d.]+\s+\]/g, (m) => m.replace(/\s+/g, ' ').replace('[ ', '[').replace(' ]', ']')).replace(/"tris": \{\s+([^}]*?)\s+\}/g, (m, b) => `"tris": { ${b.replace(/\s+/g, ' ')} }`)}\n`);
  console.log(`${file}: ${r.regions.map((v) => `${v.name} ${v.tris.near}`).join(', ')}`); process.exit(0);
}

/** Loose crumbs away, vertices in the order of their first use. */
function tidy(m, least = 300) {
  const n = m.pos.length / 3, root = Int32Array.from({ length: n }, (_, i) => i), size = new Uint32Array(n), find = (i) => { while (root[i] !== i) { root[i] = root[root[i]]; i = root[i]; } return i; }, map = new Int32Array(n).fill(-1), pos = [], nrm = [], idx = [];
  for (let i = 0; i < m.idx.length; i += 3) { const a = find(m.idx[i]); root[find(m.idx[i + 1])] = a; root[find(m.idx[i + 2])] = a; } for (let i = 0; i < n; i++) size[find(i)]++;
  for (let i = 0; i < m.idx.length; i += 3) if (size[find(m.idx[i])] >= least) for (let k = 0; k < 3; k++) { const v = m.idx[i + k]; if (map[v] < 0) { map[v] = pos.length / 3; for (let c = 0; c < 3; c++) { pos.push(m.pos[v * 3 + c]); nrm.push(m.nrm[v * 3 + c]); } } idx.push(map[v]); }
  return { pos: Float32Array.from(pos), nrm: Float32Array.from(nrm), idx: Uint32Array.from(idx) };
}
/** The round foot of a breast sinks into its block: what hangs lower than `y` is pressed flat, for the packed files stand on their base within a centimetre (tests/landmark.baked-statues.test.js). */
function foot(m, y = -0.006) { let n = 0; for (let i = 1; i < m.pos.length; i += 3) if (m.pos[i] < y) { m.pos[i] = y; m.nrm[i - 1] = 0; m.nrm[i] = -1; m.nrm[i + 1] = 0; n++; } return n; }
let mesh, cams;
if (args.head) { const o = person(P, { level: Number(args.level || 3), log: console.log }); if (P.hair && args.head !== 'bare') { const { globe } = await import('./lib/head/solid.js'); o.G = globe(o.skin, [0, 0.02, -0.012]); o.more = P.hair(o); } mesh = join(o.skin, ...o.eyes, ...(o.more || []).map((m) => m[0]).filter((m) => m.pos)); cams = photos.map((p, k) => bareLens(o.cams[k], p.zoom)); } else {
  if (args.from) { const m = await openSculpt(readFileSync(resolve(args.from))), dy = Number(args.dy || 0); mesh = { pos: Float32Array.from(m.pos, (v, i) => v - (i % 3 === 1 ? dy : 0)), nrm: Float32Array.from(m.nrm), idx: Uint32Array.from(m.idx) }; if (args.foot) args.save = args.foot; } else {
    const params = { parts: args.parts ? String(args.parts).split(',') : null }, pool = await startPool(url, 'build', params, Number(args.threads || 2)), final = !!args.final, split = (args.fine || final) && mod.FINE, cell = Number(args.cell || (final ? 2.6 : 2)) / 1000, whole = final || (mod.CLOSED && !args.box) ? mod.build(params) : null;
    const job = { bounds: args.box ? nums(args.box) : mod.BOUNDS, cell, safety: Number(args.safety || (final ? 2 : 1.6)), slack: 0, field: mod.CLOSED ? whole : null };
    mesh = await (split ? castSplit(pool, { ...job, split, limit: final ? 1 << 20 : Infinity }) : pool.polygonise(job)); if (final) mesh = await closer(pool, mesh, split ? cell / 2 : cell, [...closeBoxes(whole.head.o, whole.head.to), ...(mod.CLOSE || [])]); await pool.close(); mesh = tidy(mesh);
    if (final) args.save = args.final;
  }
  if (args.save) {
    if (args.final || args.foot) foot(mesh);
    let hi = -9; for (let i = 1; i < mesh.pos.length; i += 3) hi = Math.max(hi, mesh.pos[i]); console.log(`${mesh.pos.length / 3} vertices, ${hi.toFixed(3)} m high`);
    writeFileSync(resolve(args.save), gzipSync(encodeSculpt({ pos: mesh.pos, nrm: mesh.nrm, cav: new Float32Array(mesh.pos.length / 3), idx: mesh.idx }), { level: 4 }));
  }
  // a study of a head without a breast stands in the frame of the fit
  if (!mod.PHOTOS) cams = person(P, { level: 2 }).cams.map((c, k) => { const b = bareLens(c, photos[k].zoom); return { ...b, project: (x, y, z, o) => b.project(x * 1000, y * 1000, z * 1000, o) }; });
  else cams = mod.PHOTOS.map((p) => { const c = p.cam, q = [0, 0, 0]; return { R: [c.right, c.up, c.dir], project(x, y, z, o) { q[0] = x; q[1] = y; q[2] = z; const r = c.project(q); o[0] = r[0]; o[1] = r[1]; o[2] = r[2]; return o; } }; });
  if (mod.SOCLE && args.socle !== 'no') mesh = join(mesh, mod.SOCLE());
}
console.log(`${id}: ${mesh.idx.length / 3} triangles, ${((Date.now() - t0) / 1000).toFixed(0)} s`);

/** The outline of ours against the one drawn on the photograph, in its pixels. */
function gap(cam, k) {
  const list = Object.entries(photos[k].outline || {}).filter(([n]) => !/neck/.test(n)).flatMap(([, l]) => l).map((l) => l.map((p) => bare(k, p))); if (!list.length) return;
  const n = mesh.pos.length / 3, S = 2, W = 2400, hh = 2600, seen = new Uint8Array(W * hh), q = [0, 0, 0], X = new Float32Array(n), Y = new Float32Array(n); for (let i = 0; i < n; i++) { cam.project(mesh.pos[i * 3], mesh.pos[i * 3 + 1], mesh.pos[i * 3 + 2], q); X[i] = q[0] * S; Y[i] = q[1] * S; }
  for (let t = 0; t < mesh.idx.length; t += 3) { const [a, b, c] = [mesh.idx[t], mesh.idx[t + 1], mesh.idx[t + 2]], x0 = Math.max(0, Math.floor(Math.min(X[a], X[b], X[c]))), x1 = Math.min(W - 1, Math.ceil(Math.max(X[a], X[b], X[c]))), y0 = Math.max(0, Math.floor(Math.min(Y[a], Y[b], Y[c]))), y1 = Math.min(hh - 1, Math.ceil(Math.max(Y[a], Y[b], Y[c]))); if (x1 - x0 > 160) continue;
    // the triangle itself, half a pixel round it: the box round a large triangle of a packed level would count as marble
    const turn = (X[b] - X[a]) * (Y[c] - Y[a]) - (Y[b] - Y[a]) * (X[c] - X[a]) < 0 ? -1 : 1, E = [[a, b], [b, c], [c, a]].map(([i, j]) => { const ex = (X[j] - X[i]) * turn, ey = (Y[j] - Y[i]) * turn; return [ex, ey, X[i], Y[i], 0.5 * Math.hypot(ex, ey) + 1e-6]; });
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (E.every(([ex, ey, px, py, tol]) => ex * (y - py) - ey * (x - px) >= -tol)) seen[y * W + x] = 1;
  }
  cam.project(0, -20 / (args.head ? 1 : 1000), 0, q); const all = list.flat(), mx = args.head ? q[0] : all.reduce((s, p) => s + p[0], 0) / all.length, my = args.head ? q[1] : all.reduce((s, p) => s + p[1], 0) / all.length, off = [];
  for (const l of list) for (let i = 0; i + 1 < l.length; i++) for (const f of [0.25, 0.75]) { const x = l[i][0] + (l[i + 1][0] - l[i][0]) * f, y = l[i][1] + (l[i + 1][1] - l[i][1]) * f, d = Math.hypot(x - mx, y - my), ux = (x - mx) / d, uy = (y - my) / d; let last = null; for (let s = -30; s <= 40; s += 0.5) { const a = Math.round((x + ux * s) * S), b = Math.round((y + uy * s) * S); if (seen[b * W + a]) last = s; } if (last !== null && last < 38) off.push(last); }
  if (off.length) { off.sort((a, b) => a - b); console.log(`photo ${k}: outline ${off[off.length >> 1].toFixed(1)} px in the middle, from ${off[0].toFixed(1)} to ${off[off.length - 1].toFixed(1)} (+ = ours is wider), 1 px of it = ${(1 / photos[k].pose.s * (photos[k].zoom || [0, 0, 1])[2]).toFixed(2)} mm`); }
}
const list = [], light = LIGHTS[args.light || 'even'], look = { gain: args.light && args.light !== 'even' ? 1 : 0.62, bg: args.light === 'noon' ? [52, 66, 44] : [10, 9, 9] };
const study = args.head || !mod.PHOTOS, wide = study ? photos : mod.PHOTOS;
for (const v of String(args.views || (args.head ? 'photo,0,40,90' : 'photo,0,40,90,180')).split(',')) {
  const m = /^photo(\d*)$/.exec(v);
  if (m) { const k = Number(m[1] || 0), b = args.crop && k === Number(args.photo || 0) ? nums(args.crop) : study ? [...bare(k, photos[k].box), ...bare(k, photos[k].box.slice(2))] : wide[k].crop, dots = args.marks ? [...Object.values(photos[k].marks || {}), ...Object.values(photos[k].lines || {}).flat(), ...Object.values(photos[k].outline || {}).flat(2)].map((p) => bare(k, p)) : []; gap(cams[k], k); const w = through(cams[k], b, H); if (!args.alone) list.push(piece(wide[k].file, b, H, dots)); list.push(...shoot(mesh, [w], light, w.R, look)); } else {
    const [yaw, pitch = 0, span, x, y, z] = v.split('/').map(Number), b = mod.BOUNDS, w = turned({ yaw, pitch, span: span || (args.head ? 330 : (b[4] - b[1]) * 1.12), at: Number.isFinite(z) ? [x, y, z] : args.head ? [0, -25, 0] : [0, (b[1] + b[4]) / 2, 0], dist: args.head ? 2600 : 2.6, H, aspect: Number(args.aspect || 0.8) }); list.push(...shoot(mesh, [w], light, w.R, look)); }
}
const s = strip(list); writePNG(out, s.W, s.H, s.rgb); console.log(`${out} ${s.W}x${s.H}, ${((Date.now() - t0) / 1000).toFixed(0)} s`);

