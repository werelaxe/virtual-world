#!/usr/bin/env node
/**
 * Headless screenshot of the running city.
 *
 *   npm run shot -- --pos=59.9386,30.3161,1.7 --look=0,5 --time=13 --out=.shots/me/palace.png
 *
 * Starts its own Vite dev server on a free port (or a static server for the build with --dist), opens the
 * page in headless Chromium with `shot=1` (no overlay, no pointer lock, clock frozen), waits for the engine's
 * ready signal and for the loading counters to stay at zero, then saves a PNG.
 *
 * Options
 *   --pos=lat,lon[,alt]   position; alt = eye height in metres: omitted or <= 3 stands on the ground,
 *                         above 3 flies with the camera at world y = alt
 *   --look=yaw,pitch      degrees; yaw is a compass bearing (0 north, 90 east), pitch positive up
 *   --at=<landmark id>    start at a landmark of the city config instead of --pos
 *   --time=<hours>        local time of day, e.g. 13 or 22.5 (default 13)
 *   --day=<1..365>        day of the year for the sun path (default 172, June 21)
 *   --quality=low|medium|high|ultra
 *   --systems=a,b,c       load only these systems (plus dependencies)
 *   --city=<id>           city directory under public/data (default: first of cities.json, else spb)
 *   --size=WxH            viewport, default 1280x720
 *   --wait=<ms>           extra wait after everything has loaded
 *   --eval=<js>           body of an async function (ctx, vw) run in the page before the picture; its return
 *                         value is printed as JSON on a line starting with "eval: "
 *   --out=<file.png>      default .shots/shot.png
 *   --stats               print renderer and engine statistics as JSON on stdout
 *   --debug               show the debug overlay in the picture
 *   --param k=v           extra URL parameter (repeatable)
 *   --hash                pass the parameters in the URL hash instead of the query string
 *   --interactive         do not add shot=1 (start overlay visible, clock running)
 *   --dist                use the production build in dist/ (run `npm run build` first)
 *   --timeout=<seconds>   default 180
 *   --strict              also fail on console errors, failed requests and tiles that could not be loaded
 *   --warnings            print console warnings too
 *
 * Exit code: 0 fine; 1 the page threw, a system failed or the engine did not start (with --strict also
 * console errors); 2 bad usage; 3 timed out while the world was still loading (the picture is still saved).
 */
import path from 'node:path';
import { ROOT, parseArgs, startServer, launchBrowser, buildUrl, runPose, reportProblems } from './lib.mjs';

const args = parseArgs(process.argv.slice(2), {
  flags: ['stats', 'debug', 'hash', 'interactive', 'dist', 'strict', 'warnings', 'help'],
  multi: ['param'],
});

if (args.help) {
  console.log('See the header of scripts/shot.mjs for the options.');
  process.exit(0);
}

let width = 1280;
let height = 720;
if (args.size) {
  const m = /^(\d+)x(\d+)$/.exec(String(args.size));
  if (!m) {
    console.error('--size must look like 1280x720');
    process.exit(2);
  }
  width = +m[1];
  height = +m[2];
}
const out = path.resolve(ROOT, typeof args.out === 'string' ? args.out : '.shots/shot.png');

let server;
let browser;
let code = 0;
try {
  [server, browser] = await Promise.all([startServer({ dist: !!args.dist }), launchBrowser()]);
  const url = buildUrl(server.url, {
    pos: args.pos,
    look: args.look,
    time: args.time,
    day: args.day,
    quality: args.quality,
    systems: args.systems,
    city: args.city,
    at: args.at,
    debug: !!args.debug,
    interactive: !!args.interactive,
    useHash: !!args.hash,
    params: args.param,
  });
  const r = await runPose(browser, url, {
    width,
    height,
    out,
    wait: args.wait ? Number(args.wait) : 0,
    evalJs: typeof args.eval === 'string' ? args.eval : undefined,
    timeout: args.timeout ? Number(args.timeout) : undefined,
  });
  reportProblems(r, { warnings: !!args.warnings });
  if (r.evalResult !== undefined) console.log('eval: ' + JSON.stringify(r.evalResult));
  if (args.stats && r.stats) console.log(JSON.stringify(r.stats, null, 2));
  if (r.stats) {
    const s = r.stats;
    console.error(
      `saved ${path.relative(process.cwd(), out)} (${width}x${height}, ${(r.ms / 1000).toFixed(1)} s) — ` +
        `draw calls ${s.drawCalls}, triangles ${s.triangles}, frame ${s.frameMs} ms`,
    );
  }
  if (r.bootError || r.pageErrors.length || r.systemErrors.length) code = 1;
  else if (args.strict && (r.consoleErrors.length || r.failedRequests.length || r.tileHoles)) code = 1;
  else if (r.idleTimeout) code = 3;
} catch (err) {
  console.error(err.stack || String(err));
  code = 1;
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) await server.close().catch(() => {});
}
process.exit(code);
