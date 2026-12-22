#!/usr/bin/env node
/**
 * Hosting build for static hosts that only serve a fixed list of file types (no `.vwz`, no `.vws`).
 *
 *   npm run build && node scripts/host-build.mjs [--dist=dist] [--out=dist-host] [--city=spb]
 *
 * Copies `dist/` to `dist-host/`, stores every `.vwz` file (gzip JSON) as plain `.json` under the same
 * name, and marks the city manifests with `"plainData": true`, which makes `City.dataUrl` ask for `.json`.
 * The sculpted statues (`assets/*.vws`) become `*.vws.json`, a JSON string with the file in base64 (`openSculpt` in
 * src/world/landmark/sculptFormat.js reads both), and their names in the code are changed to match.
 * The test city `_test` is left out. Prints the file list as JSON batches for upload tools that take at most
 * 256 files and 64 MiB per call (`dist-host/.publish-<n>.json`).
 */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const m = /^--([^=]+)(?:=(.*))?$/.exec(a);
    return m ? [m[1], m[2] ?? true] : [a, true];
  }),
);
const SRC = resolve(ROOT, typeof args.dist === 'string' ? args.dist : 'dist');
const OUT = resolve(ROOT, typeof args.out === 'string' ? args.out : 'dist-host');
const MAX_FILES = 200;
const MAX_BYTES = 56 * 1024 * 1024;

if (!existsSync(join(SRC, 'index.html'))) {
  console.error(`${SRC}: no index.html; run "npm run build" first`);
  process.exit(1);
}
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

// The sculpts: the name of every file the code asks for, and the name it gets here.
const sculpts = walk(SRC).filter((f) => f.endsWith('.vws')).map((f) => f.split(sep).pop());
let converted = 0;
let escaped = 0;
let rawBytes = 0;
for (const file of walk(SRC)) {
  const rel = relative(SRC, file);
  const parts = rel.split(sep);
  if (parts[0] === 'data' && parts[1] && parts[1].startsWith('_')) continue; // test fixtures
  const target = join(OUT, rel);
  mkdirSync(join(target, '..'), { recursive: true });
  if (rel.endsWith('.vwz')) {
    const bytes = readFileSync(file);
    const plain = bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes) : bytes;
    writeFileSync(`${target.slice(0, -4)}.json`, plain);
    converted++;
    rawBytes += plain.length;
  } else if (rel.endsWith('.vws')) {
    writeFileSync(`${target}.json`, JSON.stringify(readFileSync(file).toString('base64')));
  } else if (parts[0] === 'data' && parts.length === 3 && parts[2] === 'manifest.json') {
    const manifest = JSON.parse(readFileSync(file, 'utf8'));
    manifest.plainData = true;
    writeFileSync(target, JSON.stringify(manifest));
  } else if (/\.(js|mjs|css|html|json)$/.test(rel)) {
    // Strict hosts refuse text files that contain raw control bytes (a minifier emits them for escapes such
    // as "\u0001" inside string literals). Write them back as escapes, which mean the same in a string, a
    // template or a regular expression.
    let text = readFileSync(file, 'utf8');
    if (/\.m?js$/.test(rel)) for (const name of sculpts) text = text.replaceAll(name, `${name}.json`);
    // eslint-disable-next-line no-control-regex
    const clean = text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, (c) => `\\x${c.charCodeAt(0).toString(16).padStart(2, '0')}`);
    if (clean !== text) escaped++;
    writeFileSync(target, clean);
  } else {
    cpSync(file, target);
  }
}
if (escaped) console.log(`host build: escaped raw control characters in ${escaped} text file(s)`);

// Upload batches: index.html and the code first, then data.
const files = walk(OUT)
  .filter((f) => !relative(OUT, f).startsWith('.publish-'))
  .map((f) => ({ as: relative(OUT, f).split(sep).join('/'), path: f, size: statSync(f).size }));
const rank = (f) => (f.as === 'index.html' ? 0 : f.as.startsWith('assets/') ? 1 : f.as.includes('/chunks/') ? 3 : 2);
files.sort((a, b) => rank(a) - rank(b) || (a.as < b.as ? -1 : 1));
const batches = [[]];
let count = 0;
let bytes = 0;
for (const f of files) {
  if (count + 1 > MAX_FILES || bytes + f.size > MAX_BYTES) {
    batches.push([]);
    count = 0;
    bytes = 0;
  }
  batches[batches.length - 1].push({ as: f.as, path: f.path });
  count++;
  bytes += f.size;
}
batches.forEach((b, k) => writeFileSync(join(OUT, `.publish-${k + 1}.json`), JSON.stringify(b)));
const total = files.reduce((s, f) => s + f.size, 0);
console.log(
  `host build: ${files.length} files, ${(total / 1048576).toFixed(1)} MiB in ${OUT}; ` +
    `${converted} data files stored as plain JSON (${(rawBytes / 1048576).toFixed(1)} MiB); ${sculpts.length} sculpts as text; ` +
    `${batches.length} upload batch(es): ${batches.map((b) => b.length).join(', ')} files`,
);
