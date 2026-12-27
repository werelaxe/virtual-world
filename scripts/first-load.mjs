#!/usr/bin/env node
/**
 * How much a visitor downloads before a city can be walked: the size on the cards of the first screen, and a budget.
 *
 *   npm run build && node scripts/first-load.mjs [--city=<id>] [--write] [--list] [--limit=28.5] [--timeout=600]
 *
 * Serves `dist/`, opens the plain address, picks the city on its card like a player and counts every answer, once a file:
 * before the click, until the first frame (`ready`) and until everything in range has been on screen for some seconds (`idle`).
 * `first` in `cities.json` is what came after the click, both parts, as the files lie on the host (a host that packs text
 * sends less: the column `gz`); `--write` keeps it there, in `public/data/` and in `dist/data/`. Exit code 1 when a city is above
 * `--limit` megabytes (28.5: the 27.3 until the first frame, which docs/design/plan.md 3 allows, and the 1.2 of landmark models that
 * the opening flight passes; the sum, because on a slow machine the first frame comes before the tiles), asked
 * for a file of another city, or asked for anything of a city before the click.
 * `--list` names the files, the big ones first. Run it at a release, not at every build.
 */
import { promises as fs, existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { ROOT, entryFiles, launchBrowser, parseArgs, startServer } from './lib.mjs';

const args = parseArgs(process.argv.slice(2), { flags: ['write', 'list', 'help'] });
if (args.help) {
  console.log('See the header of scripts/first-load.mjs.');
  process.exit(0);
}
const LIMIT = Number(args.limit) || 28.5;
const timeout = (Number(args.timeout) || 600) * 1000;
const dist = path.join(ROOT, 'dist');
const listFile = path.join(dist, 'data', 'cities.json');
const list = JSON.parse(await fs.readFile(listFile, 'utf8'));
const entry = entryFiles();
const wanted = typeof args.city === 'string' ? list.filter((c) => c.id === args.city) : list;
if (!wanted.length) throw new Error(`no such city in dist/data/cities.json: ${args.city}`);

/** Kinds of files, for the table. */
const KINDS = [
  ['tiles', /\/chunks\//],
  ['far', /\/far/],
  ['nav', /\/nav\./],
  ['plan', /overview/],
  ['textures', /\/textures\//],
  ['sounds', /\/(sounds|voices)\//],
  ['landmarks', /start-.*\.vws|\.vws$/],
  ['data', /\/data\//],
  ['cards', /\/cards\//],
  ['code', /\.(js|css|html)$|\/$/],
];
const kindOf = (p) => (KINDS.find(([, re]) => re.test(p)) || ['other'])[0];
const mb = (b) => (b / 1e6).toFixed(2).padStart(7);

/** Bytes of a file of the build; 0 when it is not one. */
const sizeOf = (p) => {
  const file = path.join(dist, p === '/' ? 'index.html' : p);
  return existsSync(file) && statSync(file).isFile() ? statSync(file).size : 0;
};

async function measure(browser, base, city) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const seen = new Map(); // path -> phase
  let phase = 'before';
  // (the requests of the workers come here too)
  context.on('request', (r) => {
    const p = decodeURIComponent(r.url().replace(/[?#].*$/, ''));
    if (p.startsWith(base) && !seen.has(p.slice(base.length - 1))) seen.set(p.slice(base.length - 1), phase);
  });
  try {
    await page.goto(base, { waitUntil: 'load' });
    if (list.length > 1) {
      await page.waitForSelector('.vw-choose-card');
      await page.waitForLoadState('networkidle');
      phase = 'ready';
      await page.click(`.vw-choose-card[data-city="${city.id}"]`);
    }
    phase = 'ready';
    const t0 = Date.now();
    await page.waitForFunction(() => window.__vw && window.__vw.ctx && window.__vw.ctx.engine.isReady, null, { timeout });
    const ready = Date.now() - t0;
    phase = 'idle';
    // (idle for a moment is not enough: the tiles are asked for in turns, and the opening flight looks at two places)
    const end = Date.now() + timeout;
    let since = 0;
    while (Date.now() < end) {
      const s = await page.evaluate(() => ({ idle: window.__vw.stats().idle, near: !window.__vw.ctx.world.tiles || window.__vw.ctx.world.tiles.stats.nearReadyMs !== null }));
      if (!s.idle || !s.near) since = 0;
      else if (!since) since = Date.now();
      else if (Date.now() - since > 4000) break;
      await new Promise((r) => setTimeout(r, 400));
    }
    if (!since) console.log('  (not idle in time: what came until now is counted)');
    const sums = {};
    for (const [p, ph] of seen) {
      const file = path.join(dist, p === '/' ? 'index.html' : p);
      if (!existsSync(file) || !statSync(file).isFile()) continue;
      const raw = statSync(file).size;
      const gz = /\.(js|css|html|json)$/.test(file) ? gzipSync(readFileSync(file)).length : raw;
      for (const key of [ph, `${ph} · ${kindOf(p)}`]) {
        const s = (sums[key] = sums[key] || { n: 0, raw: 0, gz: 0 });
        s.n++;
        s.raw += raw;
        s.gz += gz;
      }
    }
    return { sums, ready, seen };
  } finally {
    await context.close().catch(() => {});
  }
}

let server;
let browser;
let bad = 0;
try {
  [server, browser] = await Promise.all([startServer({ dist: true }), launchBrowser()]);
  for (const city of wanted) {
    const { sums, ready, seen } = await measure(browser, server.url, city);
    console.log(`${city.id}: first frame ${(ready / 1000).toFixed(1)} s after the click (software renderer)\n  files  raw MB   gz MB`);
    for (const key of Object.keys(sums).sort()) console.log(`  ${String(sums[key].n).padStart(5)} ${mb(sums[key].raw)} ${mb(sums[key].gz)}  ${key}`);
    if (args.list) for (const [p, ph, n] of [...seen].map(([p, ph]) => [p, ph, sizeOf(p)]).sort((a, b) => b[2] - a[2])) if (n >= 5e4) console.log(`  ${mb(n)}  ${ph}  ${p}`);
    const first = ['ready', 'idle'].reduce((n, k) => n + (sums[k] ? sums[k].raw : 0), 0);
    const foreign = [...seen.keys()].filter((p) => list.some((c) => c.id !== city.id && (p.includes(`/data/${c.id}/`) || p.includes(`start-${c.id}`))));
    const early = list.length > 1 ? [...seen].filter(([p, ph]) => ph === 'before' && !entry.includes(p) && !/^\/$|^\/data\/cities\.json$|^\/cards\//.test(p)).map(([p]) => p) : [];
    const problem = first / 1e6 > LIMIT ? `above the budget of ${LIMIT} MB` : foreign.length ? `asked for another city: ${foreign.slice(0, 4).join(', ')}` : early.length ? `asked for before the choice: ${early.slice(0, 4).join(', ')}` : null;
    console.log(`${problem ? 'FAIL' : 'ok  '} ${city.id}: first load ${(first / 1e6).toFixed(1)} MB${problem ? `, ${problem}` : ''}`);
    if (problem) bad++;
    if (args.write) {
      for (const file of [listFile, path.join(ROOT, 'public', 'data', 'cities.json')]) {
        const now = JSON.parse(await fs.readFile(file, 'utf8'));
        const entry = now.find((c) => c.id === city.id);
        if (!entry) continue;
        entry.first = Math.round(first / 1e5) * 1e5;
        await fs.writeFile(file, `${JSON.stringify(now, null, 1)}\n`);
      }
    }
  }
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) await server.close().catch(() => {});
}
process.exit(bad ? 1 : 0);
