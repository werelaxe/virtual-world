#!/usr/bin/env node
/**
 * Smoke test: boots the engine in headless Chromium at a few poses and fails on any error.
 *
 *   npm run check                 against the Vite dev server
 *   npm run check -- --dist       against the production build (runs `vite build` first), served under a
 *                                 sub-path like the real host
 *
 * What it does:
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
import { ROOT, parseArgs, startServer, launchBrowser, buildUrl, runPose, reportProblems } from './lib.mjs';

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
