/**
 * Shared helpers of scripts/shot.mjs and scripts/check.mjs: argument parsing, a private web server on a free
 * port (Vite dev server, or a static server for the production build), headless Chromium through the
 * globally installed Playwright, and "open a pose, wait until the world has loaded, take a picture".
 */
import { createRequire } from 'node:module';
import { createServer as createHttpServer } from 'node:http';
import { promises as fs, existsSync, createReadStream } from 'node:fs';
import * as fsSync from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/* ------------------------------------------------------------------------------------------ arguments */

/**
 * Parse `--key=value`, `--key value` and `--flag`. Repeated keys collect into arrays for the names in
 * `multi`.
 * @param {string[]} argv
 * @param {{flags?: string[], multi?: string[]}} [spec]
 * @returns {{[key: string]: any, _: string[]}}
 */
export function parseArgs(argv, spec = {}) {
  const flags = new Set(spec.flags || []);
  const multi = new Set(spec.multi || []);
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) {
      out._.push(a);
      continue;
    }
    let key = a.slice(2);
    let value;
    const eq = key.indexOf('=');
    if (eq >= 0) {
      value = key.slice(eq + 1);
      key = key.slice(0, eq);
    } else if (flags.has(key)) {
      value = true;
    } else if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) {
      value = argv[++i];
    } else {
      value = true;
    }
    if (multi.has(key)) (out[key] = out[key] || []).push(value);
    else out[key] = value;
  }
  return out;
}

/* --------------------------------------------------------------------------------------------- server */

/** @returns {Promise<number>} a TCP port that is free right now */
export function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.vwz': 'application/octet-stream',
  '.map': 'application/json',
};

/**
 * Serve the production build (`dist/`) under a sub-path, the way it is hosted for real, so that a build
 * with absolute URLs would fail here.
 * @returns {Promise<{url: string, close: () => Promise<void>}>}
 */
async function startStaticServer() {
  const dist = path.join(ROOT, 'dist');
  if (!existsSync(path.join(dist, 'index.html'))) {
    throw new Error('dist/index.html not found: run `npm run build` first');
  }
  const prefix = '/hosted/sub-path/';
  const server = createHttpServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://x');
      let p = decodeURIComponent(url.pathname);
      if (!p.startsWith(prefix)) {
        res.writeHead(404).end('not found');
        return;
      }
      p = p.slice(prefix.length) || 'index.html';
      const file = path.join(dist, p);
      if (!file.startsWith(dist)) {
        res.writeHead(403).end();
        return;
      }
      const st = await fs.stat(file).catch(() => null);
      if (!st || !st.isFile()) {
        res.writeHead(404).end('not found');
        return;
      }
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
        'Content-Length': st.size,
        'Cache-Control': 'no-store',
      });
      createReadStream(file).pipe(res);
    } catch (err) {
      res.writeHead(500).end(String(err));
    }
  });
  const port = await freePort();
  await new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  return {
    url: `http://127.0.0.1:${port}${prefix}`,
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}

/**
 * The code a plain visit to the build loads by itself: the entry script and what it imports at once.
 * @returns {string[]} paths as the page asks for them, `/assets/…`
 */
export function entryFiles() {
  const dist = path.join(ROOT, 'dist');
  const html = fsSync.readFileSync(path.join(dist, 'index.html'), 'utf8');
  const out = new Set();
  const add = (file) => {
    if (out.has(file) || !existsSync(path.join(dist, file))) return;
    out.add(file);
    if (!file.endsWith('.js')) return;
    const code = fsSync.readFileSync(path.join(dist, file), 'utf8');
    for (const m of code.matchAll(/(?:^|[;}\n])\s*(?:import|export)(?:[\w*{}$,\s]+from)?\s*["']\.\/([^"']+)["']/g)) add(`/assets/${m[1]}`);
  };
  for (const m of html.matchAll(/(?:src|href)="\.?\/?(assets\/[^"]+)"/g)) add(`/${m[1]}`);
  return [...out];
}

/**
 * Start a private web server on a free port.
 * @param {{dist?: boolean}} [opts] `dist: true` serves the production build instead of the dev server
 * @returns {Promise<{url: string, close: () => Promise<void>}>} `url` ends with a slash
 */
export async function startServer(opts = {}) {
  if (opts.dist) return startStaticServer();
  const { createServer } = await import('vite');
  const port = await freePort();
  const server = await createServer({
    root: ROOT,
    logLevel: 'warn',
    clearScreen: false,
    server: {
      port,
      strictPort: true,
      host: '127.0.0.1',
      // No hot reload, so files edited by someone else during the run cannot reload the page half way through. The
      // sources stay watched (`watch: null` here never reached Vite: it drops nulls when it merges configs), so a
      // server kept open serves an edited file at the next load; vite.config.js leaves out the scratch folders.
      hmr: false,
    },
  });
  await server.listen();
  return { url: `http://127.0.0.1:${port}/`, close: () => server.close() };
}

/* -------------------------------------------------------------------------------------------- browser */

/** Playwright is preinstalled globally; never add it to package.json. */
export function loadPlaywright() {
  const bases = ['/opt/node-tools/node_modules/', path.join(ROOT, 'node_modules') + '/'];
  if (process.env.NODE_PATH) for (const p of process.env.NODE_PATH.split(path.delimiter)) bases.push(p + '/');
  for (const base of bases) {
    try {
      return createRequire(base)('playwright');
    } catch {
      // try the next location
    }
  }
  throw new Error('Playwright not found (looked in /opt/node-tools/node_modules and ./node_modules)');
}

/** @returns {Promise<import('playwright').Browser>} headless Chromium (SwiftShader provides WebGL2) */
export async function launchBrowser() {
  const { chromium } = loadPlaywright();
  const slot = await acquireShotSlot();
  const browser = await chromium.launch({
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
  });
  const release = () => releaseShotSlot(slot);
  browser.on('disconnected', release);
  process.on('exit', release);
  return browser;
}

/*
 * Several agents take screenshots on this machine at the same time, and every headless browser with the
 * software renderer and a loaded city needs a few gigabytes and all the cores. A machine-wide semaphore of
 * lock directories keeps the number of browsers bounded (VW_SHOT_SLOTS, default 3): a caller simply waits
 * for its turn. A slot whose owner process is gone is reclaimed.
 */
const SHOT_SLOT_DIR = path.join(os.tmpdir(), 'vw-shot-slots');
const SHOT_SLOTS = Math.max(1, Number(process.env.VW_SHOT_SLOTS) || 3);

async function acquireShotSlot() {
  try {
    fsSync.mkdirSync(SHOT_SLOT_DIR, { recursive: true });
  } catch {
    return null;
  }
  const t0 = Date.now();
  let told = false;
  for (;;) {
    for (let k = 0; k < SHOT_SLOTS; k++) {
      const dir = path.join(SHOT_SLOT_DIR, `slot-${k}`);
      try {
        fsSync.mkdirSync(dir);
        fsSync.writeFileSync(path.join(dir, 'pid'), String(process.pid));
        return dir;
      } catch {
        // taken: is the owner still alive?
        try {
          const pid = Number(fsSync.readFileSync(path.join(dir, 'pid'), 'utf8'));
          process.kill(pid, 0);
        } catch (err) {
          const fresh = (() => {
            try {
              return Date.now() - fsSync.statSync(dir).mtimeMs < 5000;
            } catch {
              return false;
            }
          })();
          if (!fresh && (err.code === 'ESRCH' || err.code === 'ENOENT')) fsSync.rmSync(dir, { recursive: true, force: true });
        }
      }
    }
    if (Date.now() - t0 > 20 * 60 * 1000) return null; // never block for ever
    if (!told) {
      told = true;
      console.error('waiting for a free screenshot slot (other agents are rendering)...');
    }
    await new Promise((r) => setTimeout(r, 1000 + Math.random() * 1500));
  }
}

function releaseShotSlot(dir) {
  if (!dir) return;
  try {
    if (Number(fsSync.readFileSync(path.join(dir, 'pid'), 'utf8')) === process.pid) fsSync.rmSync(dir, { recursive: true, force: true });
  } catch {
    // already gone
  }
}

/**
 * Build the page URL for a pose.
 * @param {string} base server URL ending with a slash
 * @param {Object} o
 * @param {string} [o.pos] `lat,lon[,alt]`
 * @param {string} [o.look] `yaw,pitch`
 * @param {string|number} [o.time]
 * @param {string|number} [o.day]
 * @param {string} [o.quality]
 * @param {string} [o.systems]
 * @param {string} [o.city]
 * @param {string} [o.at] landmark id
 * @param {boolean} [o.debug]
 * @param {boolean} [o.interactive] leave `shot=1` out (start overlay, live clock)
 * @param {boolean} [o.useHash] put the parameters in the hash instead of the query string
 * @param {string[]} [o.params] extra `key=value` pairs
 */
export function buildUrl(base, o) {
  const q = new URLSearchParams();
  if (!o.interactive) q.set('shot', '1');
  for (const key of ['city', 'pos', 'look', 'time', 'day', 'quality', 'systems', 'at']) {
    if (o[key] !== undefined && o[key] !== true && o[key] !== '') q.set(key, String(o[key]));
  }
  if (o.debug) q.set('debug', '1');
  for (const kv of o.params || []) {
    const k = String(kv).indexOf('=');
    if (k > 0) q.set(kv.slice(0, k), kv.slice(k + 1));
  }
  // Keep commas readable; they are legal in query strings and hashes.
  const s = q.toString().replace(/%2C/g, ',');
  return base + (o.useHash ? '#' : '?') + s;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * @typedef {Object} PoseResult
 * @property {boolean} ok no page error, no boot failure, no failed system, no idle timeout
 * @property {string[]} pageErrors uncaught exceptions of the page
 * @property {string[]} consoleErrors `console.error` output (three.js reports shader errors this way)
 * @property {string[]} consoleWarnings
 * @property {string[]} systemErrors `"id [phase] message"` of failed / disabled systems
 * @property {string[]} failedRequests
 * @property {string|null} bootError why `__vw.ready` rejected
 * @property {string|null} idleTimeout what was still busy when the wait gave up
 * @property {number} tileHoles tiles that could not be loaded after repeated tries (`ctx.world.tiles.stats.failed`):
 *   the engine goes idle with them missing, so the picture has holes; their cause is among the console errors
 * @property {any} evalResult value returned by the `evalJs` code
 * @property {Object|null} stats `__vw.stats()` after the screenshot
 * @property {number} ms how long the pose took
 */

/**
 * Open a URL, wait until the engine is ready and idle, optionally run code and take a screenshot.
 * @param {import('playwright').Browser} browser
 * @param {string} url
 * @param {Object} [o]
 * @param {number} [o.width] viewport, default 1280
 * @param {number} [o.height] default 720
 * @param {string} [o.out] PNG path; omitted: no screenshot
 * @param {number} [o.wait] extra milliseconds to wait after the world is idle
 * @param {string} [o.evalJs] body of an async function `(ctx, vw) => ...` run in the page before the screenshot
 * @param {number} [o.timeout] seconds to wait for ready and for idle, default 180
 * @param {number} [o.settle] milliseconds the engine must stay idle, default 500
 * @param {string} [o.initScript] code run in the page before any of its scripts (Playwright `addInitScript`)
 * @returns {Promise<PoseResult>}
 */
export async function runPose(browser, url, o = {}) {
  const t0 = Date.now();
  const timeoutMs = (o.timeout || 180) * 1000;
  /** @type {PoseResult} */
  const result = {
    ok: false,
    pageErrors: [],
    consoleErrors: [],
    consoleWarnings: [],
    systemErrors: [],
    failedRequests: [],
    bootError: null,
    idleTimeout: null,
    tileHoles: 0,
    evalResult: undefined,
    stats: null,
    ms: 0,
  };
  const context = await browser.newContext({
    viewport: { width: o.width || 1280, height: o.height || 720 },
    deviceScaleFactor: 1,
  });
  if (o.initScript) await context.addInitScript(o.initScript);
  const page = await context.newPage();
  page.on('pageerror', (err) => result.pageErrors.push(String(err.stack || err.message || err)));
  page.on('console', (msg) => {
    const type = msg.type();
    if (type === 'error') result.consoleErrors.push(msg.text());
    else if (type === 'warning' && !/GPU stall due to ReadPixels/.test(msg.text())) result.consoleWarnings.push(msg.text());
  });
  page.on('requestfailed', (req) => {
    const why = req.failure() ? req.failure().errorText : '';
    if (!/ERR_ABORTED/.test(why)) result.failedRequests.push(`${req.url()} ${why}`);
  });
  page.on('response', (res) => {
    if (res.status() >= 400) result.failedRequests.push(`${res.url()} HTTP ${res.status()}`);
  });

  try {
    await page.goto(url, { waitUntil: 'load', timeout: timeoutMs });

    // 1. the engine's ready signal
    const boot = await page
      .evaluate(
        (ms) =>
          new Promise((resolve) => {
            const start = Date.now();
            const poll = () => {
              const vw = window.__vw;
              if (vw && vw.ready) {
                vw.ready.then(
                  () => resolve(null),
                  (err) => resolve(String((err && err.message) || err)),
                );
              } else if (Date.now() - start > ms) {
                resolve('window.__vw never appeared (did src/main.js load?)');
              } else {
                setTimeout(poll, 50);
              }
            };
            poll();
            setTimeout(() => resolve('timeout waiting for __vw.ready'), ms);
          }),
        timeoutMs,
      )
      .catch((err) => String(err.message || err));
    if (boot) {
      result.bootError = boot;
    } else {
      // 2. the busy counter (plus scheduler and workers) stays at zero
      const waitIdle = async () => {
        const settle = o.settle !== undefined ? o.settle : 500;
        const deadline = Date.now() + timeoutMs;
        let idleSince = 0;
        let idleFrame = 0;
        for (;;) {
          const s = await page.evaluate(() => {
            const st = window.__vw.stats();
            return { idle: st.idle, frame: st.frame, busy: st.busyLabels, scheduler: st.scheduler, workers: st.workers };
          });
          if (s.idle) {
            if (!idleSince) {
              idleSince = Date.now();
              idleFrame = s.frame;
            }
            if (Date.now() - idleSince >= settle && s.frame - idleFrame >= 3) return null;
          } else {
            idleSince = 0;
          }
          if (Date.now() > deadline) {
            return `still busy after ${o.timeout || 180} s: tokens [${s.busy.join(', ')}], scheduler ${s.scheduler}, workers queued ${s.workers.queued} running ${s.workers.running}`;
          }
          await sleep(100);
        }
      };
      result.idleTimeout = await waitIdle();
      if (o.wait > 0) await sleep(o.wait);
      if (o.evalJs) {
        result.evalResult = await page.evaluate(async (code) => {
          const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
          const fn = new AsyncFunction('ctx', 'vw', code);
          const value = await fn(window.__vw.ctx, window.__vw);
          try {
            return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
          } catch {
            return String(value);
          }
        }, o.evalJs);
        const again = await waitIdle();
        if (again && !result.idleTimeout) result.idleTimeout = again;
      }
      if (o.out) {
        await fs.mkdir(path.dirname(path.resolve(o.out)), { recursive: true });
        await page.screenshot({ path: o.out, type: 'png' });
      }
      result.stats = await page.evaluate(() => window.__vw.stats());
      result.tileHoles = await page.evaluate(() => {
        const tiles = window.__vw.ctx.world && window.__vw.ctx.world.tiles;
        return (tiles && tiles.stats && tiles.stats.failed) || 0;
      });
      for (const s of result.stats.systems || []) {
        if (s.state === 'failed' || s.state === 'disabled' || (s.state === 'ready' && s.errors > 0)) {
          result.systemErrors.push(`${s.id} [${s.phase}] ${s.error}${s.state === 'ready' ? ' (still running)' : ` (${s.state})`}`);
        } else if (s.late) {
          // its init ran out of time and never finished (the idle wait above gave up on the token `init <id>`)
          result.systemErrors.push(`${s.id} [init] ${s.error} (still initialising)`);
        }
      }
    }
  } catch (err) {
    result.pageErrors.push(`script: ${err.stack || err.message || err}`);
  } finally {
    await context.close().catch(() => {});
  }
  result.ok = !result.bootError && !result.idleTimeout && result.pageErrors.length === 0 && result.systemErrors.length === 0;
  result.ms = Date.now() - t0;
  return result;
}

/**
 * Print the problems of a pose to stderr.
 * @param {PoseResult} r
 * @param {{warnings?: boolean, label?: string}} [o]
 */
export function reportProblems(r, o = {}) {
  const tag = o.label ? `[${o.label}] ` : '';
  const say = (title, list) => {
    if (!list.length) return;
    console.error(`${tag}${title}:`);
    for (const line of list) console.error('  ' + String(line).split('\n').join('\n  '));
  };
  if (r.bootError) console.error(`${tag}BOOT FAILED: ${r.bootError}`);
  if (r.idleTimeout) console.error(`${tag}TIMEOUT: ${r.idleTimeout}`);
  if (r.tileHoles) console.error(`${tag}TILE HOLES: ${r.tileHoles} tile(s) could not be loaded (the cause is among the console errors)`);
  say('PAGE ERRORS', r.pageErrors);
  say('SYSTEM ERRORS', r.systemErrors);
  say('CONSOLE ERRORS', r.consoleErrors);
  say('FAILED REQUESTS', r.failedRequests);
  if (o.warnings) say('console warnings', r.consoleWarnings);
}
