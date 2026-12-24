#!/usr/bin/env node
/**
 * Landmark studio: one model alone on neutral ground under the real sky, several views in one picture.
 *
 *   npm run lm -- alexander-column                       # near level, five views
 *   npm run lm -- alexander-column --lod=all --time=22   # one row per level, at night
 *   npm run lm -- kit-demo --views=front,three --size=800x600
 *   npm run lm -- alexander-column --outline             # only (re)write the outline file and print it
 *
 * The first run of a model that replaces OSM buildings (`meta.replaces`) writes its outline file
 * `src/cities/<city>/landmarks/<id>.osm.json` from the baked chunks (the footprints and heights of the
 * buildings and their parts, in planar metres), which `env.outline()` reads. `--outline` rewrites it and
 * prints the outline in the model's local frame: box, edges with their lengths and compass azimuths.
 *
 * Options
 *   --lod=near|mid|far|all|near,far   levels, one row each (default near)
 *   --views=front,three,side,air,detail   any of front three side back air top street detail
 *   --cam=x,y,z,tx,ty,tz              an extra view: camera and target in the model's local metres (repeatable)
 *   --time=<hours>  --day=<1..365>    sun (default 13, day 172)
 *   --quality=low|medium|high|ultra   preset (default high)
 *   --size=WxH                        one view, default 640x400
 *   --cols=<n>                        views per row (default 3)
 *   --frames=<n>                      frames rendered per view (default 3)
 *   --out=<file.png>                  default .shots/landmarks/<id>-<lods>.png
 *   --city=<id>                       default spb
 *   --outline                         write the outline file and exit (no browser)
 *   --timeout=<s>                     default 180
 *
 * Uses the machine-wide screenshot slots of scripts/lib.mjs (`launchBrowser`).
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { ROOT, parseArgs, startServer, launchBrowser, buildUrl, runPose, reportProblems } from './lib.mjs';

const args = parseArgs(process.argv.slice(2), { flags: ['outline', 'help', 'warnings'], multi: ['cam'] });
const id = args._[0];
if (args.help || !id) {
  console.log('npm run lm -- <landmark id> [--lod=near|mid|far|all] [--views=...] [--time=13] [--outline]; see scripts/lm.mjs');
  process.exit(id ? 0 : 2);
}
const city = typeof args.city === 'string' ? args.city : 'spb';
const DEMOS = { 'kit-demo': 'src/world/landmark/demo/kit-demo.js', 'sculpture-demo': 'src/world/landmark/demo/sculpture-demo.js', 'beast-demo': 'src/world/landmark/demo/beast-demo.js', 'horse-demo': 'src/world/landmark/demo/horse-demo.js' };

/* ----------------------------------------------------------------------------------- outline sidecar */

function readVwz(file) {
  const buf = fs.readFileSync(file);
  const raw = buf[0] === 0x1f && buf[1] === 0x8b ? zlib.gunzipSync(buf) : buf;
  return JSON.parse(raw.toString('utf8'));
}

function ringsToPlanar(poly, ox, on) {
  return poly.map((r) => {
    const out = [];
    for (let k = 0; k < r.length; k += 2) out.push([+(ox + r[k] / 100).toFixed(3), +(on + r[k + 1] / 100).toFixed(3)]);
    return out;
  });
}

/** Collect the volumes of the given building ids (and their parts) from the chunks around a point. */
function collectVolumes(ids, e, n, radius = 400) {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data', city, 'manifest.json'), 'utf8'));
  const T = manifest.tileSize || 250, C = manifest.chunkTiles || 4;
  const chunks = new Set(manifest.chunks || []);
  const want = new Set(ids);
  const keys = new Set();
  for (let i = Math.floor((e - radius) / T); i <= Math.floor((e + radius) / T); i++) {
    for (let j = Math.floor((n - radius) / T); j <= Math.floor((n + radius) / T); j++) keys.add(`${Math.floor(i / C)}_${Math.floor(j / C)}`);
  }
  const vols = [];
  const seen = new Set();
  for (const key of keys) {
    if (!chunks.has(key)) continue;
    const data = readVwz(path.join(ROOT, 'public/data', city, 'chunks', `${key}.vwz`));
    for (const tk in data.tiles || {}) {
      const [ti, tj] = tk.split('_').map(Number);
      const t = data.tiles[tk];
      const ox = ti * T, on = tj * T;
      const take = (b, isPart) => {
        const rings = ringsToPlanar(b.p, ox, on);
        const k = `${isPart ? 'p' : 'b'}${b.id}:${rings[0][0]}`; // a relation may have several outlines (Apraksin Dvor)
        if (seen.has(k)) return;
        seen.add(k);
        const v = { id: b.id, h: b.h, mh: b.mh || 0, ring: rings[0], holes: rings.slice(1) };
        if (isPart) v.b = b.b;
        if (b.rs) v.rs = b.rs;
        if (b.rh) v.rh = b.rh;
        if (b.n) v.n = b.n;
        if (b.c) v.c = b.c;
        if (b.rc) v.rc = b.rc;
        if (b.lv) v.lv = b.lv;
        vols.push(v);
      };
      for (const b of t.buildings || []) if (want.has(b.id)) take(b, false);
      for (const p of t.parts || []) if (want.has(p.b) || want.has(p.id)) take(p, true);
    }
  }
  // buildings first, then parts by height
  vols.sort((a, b) => (a.b === undefined ? 0 : 1) - (b.b === undefined ? 0 : 1) || a.mh - b.mh || a.h - b.h);
  return vols;
}

async function loadMeta() {
  const file = DEMOS[id] ? path.join(ROOT, DEMOS[id]) : path.join(ROOT, 'src/cities', city, 'landmarks', `${id}.js`);
  if (!fs.existsSync(file)) throw new Error(`no model file ${path.relative(ROOT, file)}`);
  const mod = await import(pathToFileURL(file).href);
  if (!mod.meta) throw new Error(`${path.relative(ROOT, file)} has no "export const meta"`);
  return mod.meta;
}

async function writeOutline(meta, print) {
  const ids = meta.replaces || [];
  if (!ids.length) {
    if (print) console.log(`${id}: meta.replaces is empty: no outline to write`);
    return null;
  }
  const { frameOf, outlineOf } = await import(pathToFileURL(path.join(ROOT, 'src/world/landmark/frame.js')).href);
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data', city, 'manifest.json'), 'utf8'));
  const frame = frameOf(meta, { origin: manifest.origin, curbHeight: manifest.curbHeight });
  const volumes = collectVolumes(ids, frame.e, frame.n);
  const file = path.join(ROOT, 'src/cities', city, 'landmarks', `${id}.osm.json`);
  const missing = ids.filter((x) => !volumes.some((v) => v.id === x && v.b === undefined) && !volumes.some((v) => v.id === x));
  if (missing.length) console.warn(`${id}: not found within 400 m of the anchor: ${missing.join(', ')}`);
  const body = { format: 1, city, id, note: 'written by npm run lm from the baked chunks: planar metres (e, n)', volumes };
  fs.writeFileSync(file, JSON.stringify(body, null, 0).replace(/\{"id"/g, '\n{"id"') + '\n');
  if (print) {
    console.log(`wrote ${path.relative(ROOT, file)}: ${volumes.length} volumes`);
    for (const osm of ids) {
      const o = outlineOf(frame, body, osm);
      if (!o) continue;
      const f = (v) => v.toFixed(2);
      console.log(`\n${osm} ${o.name || ''}: h ${o.h} mh ${o.mh}, ${o.ring.length} vertices, ${o.parts.length} parts`);
      console.log(`  box (local): centre ${f(o.box.cx)}, ${f(o.box.cz)}  ${f(o.box.w)} x ${f(o.box.d)} m  rotY ${f(o.box.deg)}°`);
      console.log(`  bounds x ${f(o.bounds.minX)}..${f(o.bounds.maxX)}  z ${f(o.bounds.minZ)}..${f(o.bounds.maxZ)}`);
      const edges = o.edges.slice().sort((a, b) => b.len - a.len).slice(0, 12);
      for (const e of edges) console.log(`  edge ${f(e.len)} m facing ${e.azimuth.toFixed(0)}°  from (${f(e.a[0])}, ${f(e.a[1])}) to (${f(e.b[0])}, ${f(e.b[1])})`);
      for (const p of o.parts) console.log(`  part ${p.id} ${p.name || ''} h ${p.h} mh ${p.mh} box ${f(p.box.cx)},${f(p.box.cz)} ${f(p.box.w)}x${f(p.box.d)}`);
    }
  }
  return file;
}

/* -------------------------------------------------------------------------------------------- studio */

let code = 0;
let server;
let browser;
try {
  const meta = await loadMeta();
  const side = path.join(ROOT, 'src/cities', city, 'landmarks', `${id}.osm.json`);
  if (args.outline) {
    await writeOutline(meta, true);
    process.exit(0);
  }
  if ((meta.replaces || []).length && !fs.existsSync(side)) await writeOutline(meta, false);

  let [w, h] = [640, 400];
  if (args.size) {
    const m = /^(\d+)x(\d+)$/.exec(String(args.size));
    if (!m) throw new Error('--size must look like 640x400');
    [w, h] = [+m[1], +m[2]];
  }
  const lodArg = typeof args.lod === 'string' ? args.lod : 'near';
  const lods = lodArg === 'all' ? ['near', 'mid', 'far'] : lodArg.split(',').filter((l) => ['near', 'mid', 'far'].includes(l));
  const views = typeof args.views === 'string' ? args.views.split(',') : undefined;
  const cams = (args.cam || []).map((s, i) => {
    const v = String(s).split(',').map(Number);
    if (v.length < 6 || v.some((x) => !Number.isFinite(x))) throw new Error('--cam=x,y,z,tx,ty,tz');
    return { name: `cam${i + 1}`, pos: v.slice(0, 3), target: v.slice(3, 6) };
  });
  const time = args.time !== undefined ? Number(args.time) : 13;
  const out = path.resolve(ROOT, typeof args.out === 'string' ? args.out : `.shots/landmarks/${id}-${lods.join('-')}${args.time !== undefined ? '-t' + time : ''}.png`);
  fs.mkdirSync(path.dirname(out), { recursive: true });

  const t0 = Date.now();
  [server, browser] = await Promise.all([startServer({}), launchBrowser()]);
  const url = buildUrl(server.url, {
    systems: 'sky,lighting,landmarks',
    time,
    day: args.day,
    quality: args.quality || 'high',
    city: args.city,
    params: [`lmstudio=${id}`, `lmlod=${lods[0]}`],
  });
  const shoot = { lods, views, cams, time, cols: args.cols ? Number(args.cols) : 3, frames: args.frames ? Number(args.frames) : 3 };
  const r = await runPose(browser, url, {
    width: w,
    height: h,
    timeout: args.timeout ? Number(args.timeout) : undefined,
    settle: 200,
    evalJs: `const st = ctx.world.landmarks && ctx.world.landmarks.studio;
      if (!st) throw new Error('studio did not start (see the page errors)');
      return await st.shoot(${JSON.stringify(shoot)});`,
  });
  reportProblems(r, { warnings: !!args.warnings });
  const res = r.evalResult;
  if (!res || typeof res.png !== 'string') {
    console.error('no picture: ' + JSON.stringify(res).slice(0, 400));
    code = 1;
  } else {
    fs.writeFileSync(out, Buffer.from(res.png.slice(res.png.indexOf(',') + 1), 'base64'));
    for (const i of res.info) console.log(`${id} ${i.lod}: ${i.triangles} triangles, ${i.drawCalls} draw calls, built in ${i.ms} ms, ${(i.bytes / 1e6).toFixed(2)} MB`);
    console.error(`saved ${path.relative(process.cwd(), out)} in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  }
  if (r.bootError || r.pageErrors.length || r.systemErrors.length) code = 1;
} catch (err) {
  console.error(err.stack || String(err));
  code = 1;
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) await server.close().catch(() => {});
}
process.exit(code);
