#!/usr/bin/env node
/**
 * Writes the address index of the map search, `public/data/<city>/addresses.vwz` (docs/data-format.md), from the BAKED
 * chunks: nothing is downloaded and the bake is not run. Run it after every bake of the chunks; `npm run bundle` does it
 * too, and tests/address-search.test.js fails while the file does not match the chunks.
 *
 *   node scripts/addresses.mjs [--city=spb] [--check]     # --check: only compare, exit code 1 when stale
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
import { isGzip } from '../src/core/vwz.js';
import { streetKey, houseKey, houseParts } from '../src/ui/addressSearch.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => {
  const b = readFileSync(file);
  return JSON.parse((isGzip(b) ? gunzipSync(b) : b).toString('utf8'));
};
/** The outline is walked in steps of this many metres when the point nearest to the street is looked for. */
const STEP = 3;
const STREET_FLAG = 2; // wall flag STREET

/** Distance of a point to the pieces of a street, metres. */
function distTo(lines, x, y) {
  let best = Infinity;
  for (const l of lines) {
    for (let k = 0; k + 3 < l.length; k += 2) {
      const dx = l[k + 2] - l[k];
      const dy = l[k + 3] - l[k + 1];
      const t = Math.max(0, Math.min(1, ((x - l[k]) * dx + (y - l[k + 1]) * dy) / (dx * dx + dy * dy || 1)));
      const d = Math.hypot(x - l[k] - dx * t, y - l[k + 1] - dy * t);
      if (d < best) best = d;
    }
  }
  return best;
}

/** Of the points closest to the street (within 2 m) the middle one: the middle of the front, not a corner of it. */
function frontPoint(pts, dist) {
  let min = Infinity;
  for (const d of dist) if (d < min) min = d;
  const near = pts.filter((_, k) => dist[k] <= min + 2);
  const mx = near.reduce((a, p) => a + p[0], 0) / near.length;
  const my = near.reduce((a, p) => a + p[1], 0) / near.length;
  return near.reduce((a, p) => (Math.hypot(p[0] - mx, p[1] - my) < Math.hypot(a[0] - mx, a[1] - my) ? p : a));
}

/**
 * Where a house stands on its street: a point of its outline.
 * @param {{ring: number[], flags: number[]|null}} b planar metres @param {number[][]} lines pieces of its street
 */
function housePoint(b, lines) {
  const pts = [];
  const facing = [];
  for (let k = 0, n = b.ring.length / 2; k < n; k++) {
    const x0 = b.ring[2 * k];
    const y0 = b.ring[2 * k + 1];
    const x1 = b.ring[(2 * k + 2) % b.ring.length];
    const y1 = b.ring[(2 * k + 3) % b.ring.length];
    const m = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / STEP));
    for (let q = 0; q < m; q++) {
      const p = [x0 + ((x1 - x0) * (q + 0.5)) / m, y0 + ((y1 - y0) * (q + 0.5)) / m];
      pts.push(p);
      if (b.flags && b.flags[k] & STREET_FLAG) facing.push(p);
    }
  }
  if (lines) {
    const dist = pts.map((p) => distTo(lines, p[0], p[1]));
    if (Math.min(...dist) < 120) return frontPoint(pts, dist);
  }
  // the street has another name on the map (the lines of Vasilyevsky Island), or is far: any front on a street
  const some = facing.length ? facing : pts;
  return frontPoint(some, some.map(() => 0));
}

/**
 * @param {string} dir directory of the city data
 * @returns {{format: number, addresses: number, streets: Array}}
 */
export function buildIndex(dir) {
  const manifest = JSON.parse(readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  const T = manifest.tileSize;
  /** @type {Map<string, {names: Map<string, number>, lines: number[][], houses: Map<string, Object>}>} */
  const streets = new Map();
  const street = (name) => {
    const key = streetKey(name);
    let s = streets.get(key);
    if (!s) streets.set(key, (s = { names: new Map(), ways: new Map(), lines: [], houses: new Map() }));
    return s;
  };
  let addresses = 0;
  for (const file of readdirSync(path.join(dir, 'chunks')).filter((f) => f.endsWith('.vwz')).sort()) {
    for (const t of Object.values(read(path.join(dir, 'chunks', file)).tiles)) {
      const at = (p) => p.map((v, k) => (k % 2 ? t.j : t.i) * T + v / 100);
      for (const w of t.ways || []) {
        if (!w.n) continue;
        const s = street(w.n);
        s.ways.set(w.n, (s.ways.get(w.n) || 0) + 1);
        s.lines.push(at(w.pl));
      }
      for (const b of t.buildings || []) {
        const m = /^([^,]*[А-Яа-яёЁ]{3}[^,]*),\s*(.+)$/.exec(b.ad || '');
        if (!m) continue; // a number without a street
        const s = street(m[1]);
        s.names.set(m[1], (s.names.get(m[1]) || 0) + 1);
        const house = { ring: at(b.p[0]), flags: b.wf ? b.wf[0] : null, id: b.id };
        const area = Math.abs(house.ring.reduce((a, v, k, r) => (k % 2 ? a : a + v * r[(k + 3) % r.length] - r[(k + 2) % r.length] * r[k + 1]), 0));
        const old = s.houses.get(m[2]);
        // one address on several buildings: the largest of them
        if (!old || area > old.area || (area === old.area && b.id < old.id)) s.houses.set(m[2], { ...house, area });
      }
    }
  }
  const out = [];
  const common = (names) => [...names].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0];
  for (const s of streets.values()) {
    const name = s.ways.size ? common(s.ways) : common(s.names);
    // the point of a street: the vertex of it nearest to its middle
    let list = [...s.houses].map(([num, b]) => {
      const p = housePoint(b, s.lines.length ? s.lines : null);
      return { num, x: Math.round(p[0]), y: Math.round(p[1]) };
    });
    const cmp = (a, b) => {
      const p = houseParts(houseKey(a.num));
      const q = houseParts(houseKey(b.num));
      return p.n - q.n || (a.num < b.num ? -1 : a.num > b.num ? 1 : 0);
    };
    list = list.sort(cmp);
    const pts = s.lines.length ? s.lines.flatMap((l) => l.reduce((a, v, k) => (k % 2 ? a : [...a, [v, l[k + 1]]]), [])) : list.map((h) => [h.x, h.y]);
    const mid = frontPoint(pts, pts.map(() => 0));
    const row = [name, Math.round(mid[0]), Math.round(mid[1])];
    if (list.length) {
      let x = 0;
      let y = 0;
      const d = [];
      for (const h of list) {
        d.push(h.x - x, h.y - y);
        x = h.x;
        y = h.y;
      }
      row.push(list.map((h) => h.num.replace(/\|/g, '/')).join('|'), d);
      addresses += list.length;
    }
    out.push(row);
  }
  out.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1]));
  return { format: 1, addresses, streets: out };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = Object.fromEntries(process.argv.slice(2).map((a) => {
    const m = /^--([^=]+)(?:=(.*))?$/.exec(a);
    return m ? [m[1], m[2] ?? true] : [a, true];
  }));
  const dir = path.join(ROOT, 'public', 'data', typeof args.city === 'string' ? args.city : 'spb');
  const file = path.join(dir, 'addresses.vwz');
  const index = buildIndex(dir);
  const text = JSON.stringify(index);
  const same = existsSync(file) && JSON.stringify(read(file)) === text;
  const what = `${index.addresses} адресов, ${index.streets.length} улиц`;
  if (same) console.log(`[addresses] указатель адресов свежий: ${what}`);
  else if (args.check) {
    console.error('[addresses] указатель адресов устарел: node scripts/addresses.mjs');
    process.exit(1);
  } else {
    const bytes = gzipSync(text, { level: 9 });
    writeFileSync(file, bytes);
    console.log(`[addresses] ${path.relative(ROOT, file)}: ${what}, ${(bytes.length / 1024).toFixed(0)} КБ`);
  }
}
