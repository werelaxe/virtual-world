#!/usr/bin/env node
/**
 * Generates the list of parade (tier A) street centre lines of a city from its baked chunks:
 *
 *   node src/world/roads/tools/gen-parade.mjs public/data/spb > /tmp/parade.json
 *
 * The result is pasted into `src/cities/<id>/ground.js` (`parade`). Tier A is a list of street names with
 * stretches (docs/style/street.md 2.1), so it cannot be decided per tile: the ground builder needs the
 * centre lines of the neighbouring tiles too, and this list gives them to it in one piece.
 *
 * Output: `[[halfWidth, e0, n0, e1, n1, ...], ...]`, planar metres with one decimal, one entry per way piece
 * chain (pieces of one OSM way are joined again in the order of their `s0`).
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const dataDir = process.argv[2] || 'public/data/spb';
const T = 250;

/** Name -> optional stretch test on a planar point (east, north in metres from the city origin). */
const NAMES = {
  'Невский проспект': (e) => e < 2530, // up to площадь Восстания
  'Дворцовая площадь': null,
  'Дворцовый проезд': null,
  'Дворцовая набережная': null,
  'Адмиралтейская набережная': null,
  'Английская набережная': null,
  'Университетская набережная': null,
  'Адмиралтейский проспект': null,
  'Большая Морская улица': (e, n) => n > -830 && e > -480, // Nevsky to Исаакиевская площадь
  'Малая Морская улица': null,
  'Большая Конюшенная улица': null,
  'Малая Конюшенная улица': null,
  'Малая Садовая улица': null,
  'Михайловская улица': null,
  'Итальянская улица': (e) => e > 690 && e < 1090, // at площадь Искусств
  'площадь Искусств': null,
  'Инженерная улица': null,
  'Исаакиевская площадь': null,
  'Сенатская площадь': null,
  'площадь Островского': null,
  'улица Зодчего Росси': null,
  'Казанская площадь': null,
  'Миллионная улица': null,
  'Биржевая площадь': null,
  'Соляной переулок': null,
  'набережная канала Грибоедова': (e, n) => n > -400 && n < 135, // Nevsky to the Church of the Saviour
  'Конногвардейский бульвар': null,
};
const SKIP = new Set(['footway', 'path', 'steps', 'cycleway', 'service', 'track']);

/** @type {Map<number, Array<{s0: number, w: number, pl: number[]}>>} */
const byId = new Map();
for (const f of fs.readdirSync(path.join(dataDir, 'chunks'))) {
  let buf = fs.readFileSync(path.join(dataDir, 'chunks', f));
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = zlib.gunzipSync(buf);
  const chunk = JSON.parse(buf.toString('utf8'));
  for (const key in chunk.tiles) {
    const t = chunk.tiles[key];
    for (const w of t.ways || []) {
      if (!w.n || !(w.n in NAMES) || SKIP.has(w.k)) continue;
      const test = NAMES[w.n];
      const pl = [];
      for (let k = 0; k < w.pl.length; k += 2) pl.push(t.i * T + w.pl[k] / 100, t.j * T + w.pl[k + 1] / 100);
      const m = (pl.length >> 2) << 1;
      if (test && !test(pl[m], pl[m + 1])) continue;
      if (!byId.has(w.id)) byId.set(w.id, []);
      byId.get(w.id).push({ s0: w.s0 || 0, w: w.w || 6, pl });
    }
  }
}

const out = [];
for (const pieces of byId.values()) {
  pieces.sort((a, b) => a.s0 - b.s0);
  let cur = null;
  for (const p of pieces) {
    const n = cur ? cur.pl.length : 0;
    if (cur && Math.hypot(cur.pl[n - 2] - p.pl[0], cur.pl[n - 1] - p.pl[1]) < 0.05 && cur.w === p.w) {
      for (let k = 2; k < p.pl.length; k++) cur.pl.push(p.pl[k]);
    } else {
      cur = { w: p.w, pl: p.pl.slice() };
      out.push(cur);
    }
  }
}
// Drop vertices that do not bend the line (the tile borders split straight stretches).
const rows = out.map((o) => {
  const pl = o.pl;
  const keep = [pl[0], pl[1]];
  for (let k = 2; k + 2 < pl.length; k += 2) {
    const ax = keep[keep.length - 2];
    const ay = keep[keep.length - 1];
    const cross = (pl[k] - ax) * (pl[k + 3] - ay) - (pl[k + 1] - ay) * (pl[k + 2] - ax);
    const len = Math.hypot(pl[k + 2] - ax, pl[k + 3] - ay) || 1;
    if (Math.abs(cross) / len > 0.08) keep.push(pl[k], pl[k + 1]);
  }
  keep.push(pl[pl.length - 2], pl[pl.length - 1]);
  return [Math.round(o.w * 5) / 10, ...keep.map((v) => Math.round(v * 10) / 10)];
});
process.stdout.write(JSON.stringify(rows));
process.stderr.write(`${rows.length} lines, ${rows.reduce((s, r) => s + (r.length - 1) / 2, 0)} points\n`);
