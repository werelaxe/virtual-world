#!/usr/bin/env node
/**
 * Smoke test: boots the engine in headless Chromium at a few poses and fails on any error.
 *
 *   npm run check                 against the Vite dev server
 *   npm run check -- --dist       against the production build (runs `vite build` first), served under a
 *                                 sub-path like the real host
 *
 * What it does:
 * - the start without a city (`choice`): the cards come up, nothing of a city was asked for before the click (only the page,
 *   its entry script, cities.json and the cards), a click opens the city and names it in the address, «назад» and «Сменить
 *   город» bring the cards back;
 * - the test city `_test`: street level at noon, from the air at dusk on the low preset, a landmark given in
 *   the URL hash at night, a session with `?systems=` and nothing but the sky;
 * - the in-page self-test of the core services (scripts/selftest.browser.js);
 * - Saint Petersburg, the sculpted Ceres in the Summer Garden (landmarks, sky and post-processing only): her files are
 *   found under the URLs of the build, and she is on screen at her near level;
 * - every city listed in public/data/cities.json that has a manifest: spawn point and a view from the air.
 * A pose fails on an uncaught page error, a console error, a failed request, a failed or disabled system, a
 * failed boot, or when the world is still loading after the timeout. Screenshots go to .shots/check/.
 *
 * Options: --dist, --no-build (with --dist: use dist/ as it is), --timeout=<seconds per pose> (default 180 for
 * the test city, 900 for a real city), --only=<substring of pose names>.
 *
 * Why a real city gets 900 s: a pose waits until every tile in range is on screen (spb: 29 near + ~200 mid
 * tiles, ~1250 worker tasks). With the streaming fix (the task queue drains, CPU copies are freed after upload)
 * that takes about 60-85 s on the shared 4-core container with the software renderer. The rest of the 900 s is
 * headroom for a busy container (before the fix, with three browsers at once, a pose took ~460 s while the tiles
 * kept committing at a steady rate): slow is not stuck. A pose that is really stuck still fails, only later.
 */
import { promises as fs, existsSync } from 'node:fs';
import path from 'node:path';
import { ROOT, parseArgs, startServer, launchBrowser, buildUrl, runPose, reportProblems, entryFiles } from './lib.mjs';

const args = parseArgs(process.argv.slice(2), { flags: ['dist', 'no-build', 'help'] });
if (args.help) {
  console.log('See the header of scripts/check.mjs.');
  process.exit(0);
}
const outDir = path.join(ROOT, '.shots', 'check');
/** Seconds per pose: `--timeout` for every pose, else the pose's own (`timeout`), else 180. */
const timeout = args.timeout ? Number(args.timeout) : 0;
const CITY_TIMEOUT = 900;

/** @type {Array<{name: string, url: Object, timeout?: number, evalJs?: string, expect?: (r: any) => string|null}>} */
const poses = [
  { name: 'test-street-noon', url: { city: '_test', time: 13 } },
  { name: 'test-air-dusk-low', url: { city: '_test', pos: '59.9372,30.3185,180', look: '320,-28', time: 22, quality: 'low' } },
  { name: 'test-hash-landmark-night', url: { city: '_test', at: 'column', time: 1.5, useHash: true }, expect: (r) => (r.stats.player.mode === 'fly' ? null : 'the hash landmark did not move the player') },
  {
    name: 'test-systems-subset',
    url: { city: '_test', systems: 'player' },
    expect: (r) => {
      const ready = r.stats.systems.filter((s) => s.state === 'ready').map((s) => s.id).join(',');
      return ready === 'player' ? null : `expected only "player" to be loaded, got "${ready}"`;
    },
  },
  {
    name: 'test-selftest',
    url: { city: '_test', time: 15 },
    evalJs: await fs.readFile(path.join(ROOT, 'scripts', 'selftest.browser.js'), 'utf8'),
    expect: (r) => {
      const v = r.evalResult;
      if (!v || !Array.isArray(v.failed)) return 'the self-test returned nothing';
      console.log(`  self-test: ${v.passed.length} passed, ${v.failed.length} failed`);
      for (const f of v.failed) console.log(`    FAILED ${f}`);
      return v.failed.length ? `${v.failed.length} self-test check(s) failed` : null;
    },
  },
];

// A sculpted statue: its levels are files of their own, whose URLs only a build makes.
if (existsSync(path.join(ROOT, 'public', 'data', 'spb', 'manifest.json'))) {
  poses.push({
    name: 'spb-summer-garden-ceres',
    url: { city: 'spb', pos: '59.946342,30.334708,1.8', look: '53,4', time: 13, day: 172, systems: 'landmarks,sky,post,player' },
    timeout: 300,
    evalJs: `const lm = ctx.world.landmarks, c = lm.get('summer-garden-statues-ceres'), s = lm.stats();
      return { shown: c.shown, tris: c.nearTris, missing: s.missing, failed: s.failed };`,
    expect: ({ evalResult: v }) => (v && v.shown === 'near' && v.tris > 50000 && !v.missing && !v.failed ? null : `the sculpted Ceres is not there: ${JSON.stringify(v)}`),
  });
}

// Real cities, when their data has been baked.
try {
  const list = JSON.parse(await fs.readFile(path.join(ROOT, 'public', 'data', 'cities.json'), 'utf8'));
  for (const c of Array.isArray(list) ? list : []) {
    const mf = path.join(ROOT, 'public', 'data', String(c.id), 'manifest.json');
    if (!c || !/^[\w-]+$/.test(c.id) || !existsSync(mf)) continue;
    const manifest = JSON.parse(await fs.readFile(mf, 'utf8'));
    poses.push({ name: `${c.id}-spawn`, url: { city: c.id, time: 13 }, timeout: CITY_TIMEOUT });
    const s = manifest.spawn || manifest.origin;
    poses.push({ name: `${c.id}-air`, url: { city: c.id, pos: `${s.lat},${s.lon},300`, look: '30,-25', time: 19 }, timeout: CITY_TIMEOUT });
  }
} catch {
  // no cities.json yet: only the test city is checked
}

/**
 * The way a visitor comes in: the plain address, the cards, a click. When the site has one city only (or the test city is wanted
 * for speed) the list of cities is answered here with the test city as the second one; it is the one that is opened.
 * @returns {Promise<string|null>} what is wrong
 */
async function checkChoice(browser, base, dist) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const errors = [];
  let asked = [];
  page.on('pageerror', (err) => errors.push(String(err.message || err)));
  page.on('request', (r) => asked.push(r.url().slice(base.length - 1).replace(/[?#].*$/, '')));
  let list = [];
  try {
    list = JSON.parse(await fs.readFile(path.join(ROOT, 'public', 'data', 'cities.json'), 'utf8'));
  } catch {
    // no city baked yet
  }
  const cities = [...(list.length ? list : [{ id: 'spb', name: { ru: 'Санкт-Петербург' } }]), { id: '_test', name: { ru: 'Проверка' } }];
  await page.route('**/data/cities.json', (r) => r.fulfill({ json: cities }));
  await page.route('**/cards/_test.webp', (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="3"/>' }));
  const cards = () => page.waitForSelector('.vw-choose:not(.off) .vw-choose-card', { timeout: 60000 });
  const inCity = () => page.waitForFunction(() => window.__vw && window.__vw.ctx && window.__vw.ctx.engine.isReady, null, { timeout: 120000 });
  try {
    await page.goto(`${base}#quality=low`, { waitUntil: 'load' });
    await cards();
    await page.waitForLoadState('networkidle');
    const allowed = [/^\/$/, /^\/data\/cities\.json$/, /^\/cards\/[\w-]+\.webp$/];
    // the build has its entry script; the dev server serves the shared sources of it one by one: no code of a city, no system yet
    const entry = dist ? entryFiles() : [];
    if (!dist) allowed.push(/^\/(@vite|node_modules)\//, /^\/src\/(?!cities\/\w+\/)(?!ui\/ui\.js|world\/tiles\.js|render\/sky\.js)/);
    const early = asked.filter((u) => !entry.includes(u) && !allowed.some((a) => a.test(u)));
    if (early.length) return `asked for before the choice: ${early.slice(0, 8).join(', ')}`;
    if ((await page.locator('.vw-choose-card').count()) !== cities.length) return 'not one card for every city';
    for (const c of list) {
      if (!existsSync(path.join(ROOT, 'public', 'cards', `${c.id}.webp`))) return `no picture public/cards/${c.id}.webp`;
      if (!c.line || !c.first) console.log(`  note: ${c.id} has no ${c.line ? 'size of the first load (scripts/first-load.mjs --write)' : 'line'} in cities.json`);
    }
    await page.screenshot({ path: path.join(outDir, 'choice.png') });
    asked = [];
    await page.click('.vw-choose-card[data-city="_test"]');
    await inCity();
    const other = asked.filter((u) => list.some((c) => u.includes(`/data/${c.id}/`) || u.includes(`/src/cities/${c.id}/index.js`) || u.includes(`/src/cities/${c.id}/landmarks/`)));
    if (other.length) return `asked for another city: ${other.slice(0, 5).join(', ')}`;
    const at = await page.evaluate(() => ({ id: window.__vw.ctx.city.id, hash: location.hash }));
    if (at.id !== '_test' || at.hash !== '#city=_test&quality=low') return `the click led to ${JSON.stringify(at)}`;
    await page.goBack();
    await cards();
    if (await page.evaluate(() => /city=/.test(location.hash))) return '«назад» keeps the city in the address';
    await page.click('.vw-choose-card[data-city="_test"]');
    await inCity();
    await page.reload();
    await inCity(); // a reload stays in the city
    await page.locator('.vw-tab', { hasText: 'Сменить город' }).evaluate((b) => b.click());
    await cards();
    return errors.length ? `page errors: ${errors.join(' | ').slice(0, 400)}` : null;
  } catch (err) {
    return `${String(err.message || err).split('\n')[0]}${errors.length ? ` (page errors: ${errors.join(' | ').slice(0, 400)})` : ''}`;
  } finally {
    await context.close().catch(() => {});
  }
}

if (args.dist && !args['no-build']) {
  console.log('building…');
  const { build } = await import('vite');
  await build({ root: ROOT, logLevel: 'warn' });
}

let server;
let browser;
let failures = 0;
try {
  [server, browser] = await Promise.all([startServer({ dist: !!args.dist }), launchBrowser()]);
  console.log(`checking ${args.dist ? 'the production build' : 'the dev server'} at ${server.url}`);
  await fs.mkdir(outDir, { recursive: true });
  if (typeof args.only !== 'string' || 'choice'.includes(args.only)) {
    const t0 = Date.now();
    const problem = await checkChoice(browser, server.url, !!args.dist);
    console.log(`${problem ? 'FAIL' : 'ok  '} choice  (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
    if (problem) {
      failures++;
      console.log(`  -> ${problem}`);
    }
  }
  for (const pose of poses) {
    if (typeof args.only === 'string' && !pose.name.includes(args.only)) continue;
    const { useHash, ...urlOpts } = pose.url;
    const url = buildUrl(server.url, { ...urlOpts, useHash });
    const r = await runPose(browser, url, { out: path.join(outDir, pose.name + '.png'), evalJs: pose.evalJs, timeout: timeout || pose.timeout || 180 });
    let problem = null;
    if (!r.ok) problem = 'errors';
    else if (r.consoleErrors.length) problem = 'console errors';
    else if (r.failedRequests.length) problem = 'failed requests';
    else if (r.tileHoles) problem = `${r.tileHoles} tile(s) could not be loaded`;
    else if (r.stats && r.stats.city.error) problem = `city data: ${r.stats.city.error}`;
    if (!problem && pose.expect) problem = pose.expect(r);
    const s = r.stats;
    const info = s ? `${s.drawCalls} draw calls, ${s.triangles} triangles, systems: ${s.systems.filter((x) => x.state === 'ready').map((x) => x.id).join(' ')}` : 'no stats';
    console.log(`${problem ? 'FAIL' : 'ok  '} ${pose.name}  (${(r.ms / 1000).toFixed(1)} s; ${info})`);
    if (problem) {
      failures++;
      console.log(`  -> ${problem}`);
      reportProblems(r, { label: pose.name });
    }
  }
} catch (err) {
  console.error(err.stack || String(err));
  failures++;
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) await server.close().catch(() => {});
}
console.log(failures ? `\n${failures} pose(s) failed` : '\nall poses passed');
process.exit(failures ? 1 : 0);
