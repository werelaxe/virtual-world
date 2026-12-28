/**
 * How people walk, made visible: `node scripts/people/gait.mjs --tag=<name>` renders one walker of the real figure shader
 * (page scripts/people/gait/studio.js) and writes into `.shots/p2-gait/` (or `--out=<folder>`):
 *
 * - `<tag>-cycle-<speed>.png`: one cycle as 20 frames from the side, the front and a three-quarter view (two rows of ten each), at 0.8, 1.3 and
 *   1.8 m/s and running (3.2 m/s); `<tag>-cycle-<speed>.webp`: the same as an animated picture in real time, the three views side by side;
 * - `<tag>-<script>.png` and `.webp`: a start and a stop, a turn, a change of pace, a step aside, standing, a turn on the spot, the hump of a
 *   bridge, before a camera that goes along with the walker (32 frames);
 * - `<tag>.json`: stride, cadence and the walker's track for every picture.
 *
 * Options: `--only=cycle-1.3,turn` · `--seed=<n>` `--kind=<KIND>` who walks · `--lod=<0..3>` the level of detail · `--frames=<n>` (16 to 24) ·
 * `--arms=<code>` · `--female` · `--set=OLD:0.8,CHILD:0` fields of the record (look.js LAYOUT).
 * The numbers of the same walk (sliding, sinking, joint angles) come from `node scripts/people/gait-measure.mjs`.
 * Run under a picture slot: `flock .shots/.pic1 nice -n 10 node scripts/people/gait.mjs --tag=after`.
 */
import path from 'node:path';
import { promises as fs } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { startServer, launchBrowser, parseArgs, ROOT } from '../lib.mjs';

const args = parseArgs(process.argv.slice(2), { flags: ['female'] });
const tag = args.tag || 'gait';
const out = path.resolve(ROOT, args.out || '.shots/p2-gait');
const only = args.only ? String(args.only).split(',') : null;
const frames = Math.max(8, Math.min(40, Number(args.frames) || 20));
const lod = Number(args.lod) || 0;
const person = { seed: Number(args.seed ?? 8), kind: Number(args.kind ?? 0) };
if (args.arms !== undefined) person.arms = Number(args.arms);
if (args.female) person.female = true;
if (args.set) person.set = Object.fromEntries(String(args.set).split(',').map((kv) => { const [k, v] = kv.split(':'); return [k, Number(v)]; }));
const SPEEDS = [['0.8', 0.8], ['1.3', 1.3], ['1.8', 1.8], ['run', 3.2]];

/** The frames of a sheet as an animated WebP: `groups` are the views (each `per` rows of `cols` tiles); they go side by side. */
function animate(png, webp, { cols, per, groups, w, h, fps }) {
  const parts = [];
  for (let g = 0; g < groups; g++) parts.push(`[0:v]crop=${cols * w}:${per * h}:0:${g * per * h},untile=${cols}x${per},setpts=N/(${fps}*TB)[v${g}]`);
  const join = groups > 1 ? `${parts.map((_, g) => `[v${g}]`).join('')}hstack=inputs=${groups}[o]` : '[v0]copy[o]';
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-filter_complex', `${parts.join(';')};${join}`, '-map', '[o]', '-r', String(fps), '-loop', '0', '-c:v', 'libwebp_anim', '-lossless', '0', '-q:v', '62', '-compression_level', '5', webp], { encoding: 'utf8' });
  if (r.status !== 0) console.log('ffmpeg:', (r.stderr || r.error || '').toString().slice(0, 400));
}

await fs.mkdir(out, { recursive: true });
const [server, browser] = await Promise.all([startServer({}), launchBrowser()]);
const report = { tag, person, lod, pictures: {} };
try {
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 900)));
  page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 1500)); });
  await page.goto(server.url + 'scripts/people/gait/studio.html' + (args.src ? '?src=' + encodeURIComponent(args.src) : ''), { timeout: 60000 });
  await page.waitForFunction(() => window.studioReady, null, { timeout: 120000 });
  const scripts = await page.evaluate(() => window.SCRIPTS);
  if (args.bench) {
    // --bench: the time of the vertex shader of each level (and, with --src, of another tree of the sources), and the attributes each program uses
    const rows = [];
    for (const lod of [0, 1, 2, 3]) {
      for (const planned of lod < 2 ? [true, false] : [false]) {
        const b = await page.evaluate((q) => window.bench(q), { p: person, lod, planned, n: lod === 0 ? 40 : lod === 1 ? 150 : 600 });
        rows.push(b);
        console.log(JSON.stringify(b));
      }
    }
    console.log(JSON.stringify(await page.evaluate(() => window.attribs())));
    await fs.writeFile(path.join(out, `${tag}-bench.json`), JSON.stringify(rows));
  }
  if (args.svg) {
    // --svg=<file.svg>: the plot of gait-measure.mjs as a picture beside it
    const svg = await fs.readFile(path.resolve(ROOT, args.svg), 'utf8');
    const size = /width="(\d+)" height="(\d+)"/.exec(svg) || [0, 1200, 800];
    const sp = await (await browser.newContext({ viewport: { width: +size[1], height: +size[2] } })).newPage();
    await sp.setContent(`<body style="margin:0;background:#fff">${svg}</body>`);
    await sp.screenshot({ path: path.resolve(ROOT, args.svg).replace(/\.svg$/, '.png') });
    await sp.close();
  }
  const want = (name) => !args.bench && !args.svg && (!only || only.includes(name));
  const shoot = async (name, res) => {
    await page.setViewportSize({ width: res.cols * res.w, height: res.rows * res.h });
    const png = path.join(out, `${tag}-${name}.png`);
    await page.locator('#c').screenshot({ path: png });
    return png;
  };
  for (const [label, speed] of SPEEDS) {
    const name = `cycle-${label}`;
    if (!want(name)) continue;
    const t0 = Date.now();
    const res = await page.evaluate((q) => window.strip(q), { p: person, speed, n: frames, lod });
    const png = await shoot(name, res);
    animate(png, png.replace(/\.png$/, '.webp'), { cols: res.cols, per: res.per, groups: res.views, w: res.w, h: res.h, fps: Math.max(4, Math.min(50, Math.round(res.frames / res.period))) });
    report.pictures[name] = { speed, stride: +res.stride.toFixed(3), stepsPerMinute: +res.cadence.toFixed(1), height: +res.height.toFixed(3), planned: res.planned };
    console.log(name, `${Date.now() - t0} ms`, JSON.stringify(report.pictures[name]));
  }
  for (const name of scripts) {
    if (!want(name)) continue;
    const t0 = Date.now();
    const res = await page.evaluate((q) => window.scene(q), { p: person, name, lod });
    const png = await shoot(name, res);
    animate(png, png.replace(/\.png$/, '.webp'), { cols: res.cols, per: res.rows, groups: 1, w: res.w, h: res.h, fps: Math.round((res.frames - 1) / res.seconds) });
    report.pictures[name] = { seconds: res.seconds, planned: res.planned, track: res.track };
    console.log(name, `${Date.now() - t0} ms`);
  }
  if (!args.bench && !args.svg) await fs.writeFile(path.join(out, `${tag}.json`), JSON.stringify(report));
} finally {
  await browser.close();
  await server.close();
}
process.exit(0);
