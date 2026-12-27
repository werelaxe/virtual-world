#!/usr/bin/env node
/**
 * The robot walker: walks the whole city on foot, without a picture, and lists the places where a player gets stuck,
 * is shut in, falls through or is thrown about.
 *
 *   npm run robot                                     every lane of the walk graph, random walkers in yards and squares
 *   npm run robot -- --bbox=-2000,-2000,2000,1500     only a part: world x0,z0,x1,z1 in metres (z grows to the south)
 *   npm run robot -- --at=640,700 --radius=250        the surroundings of one place
 *   npm run robot -- --part=1/3                       one of three parts, to run at the same time as the others
 *
 *   npm run robot -- --city=msk                       another city than Petersburg
 *
 * Options: `--jobs=<threads>` (2) `--share=<0..1>` of the lanes (1) `--wanders=<n>` random walkers in a busy block of
 * 500 m (40) `--seed=<text>` `--walk=<0..1>` share at walking speed (0.15) `--out=<path without extension>`
 * (.shots/robot/report) `--top=<n>` clusters printed (40) `--compare=<earlier report.json>`.
 * `--all=1` walks the ways of src/cities/<id>/closedWays.js too; `--close=1` (after a walk over the whole city, does the
 * same) writes that list anew: the ways that still lead through a wall. Fix what can be fixed before. `--close=2` walks
 * without the ways of the list and adds what is found then. (A city's first list has to be named in `CLOSED_WAYS` of src/sim/nav.js.)
 * Writes `<out>.json` and `<out>.txt`. The same seed gives the same report whatever the number of threads.
 * What the kinds of trouble mean: scripts/robot/walker.mjs; what is left out of the world: scripts/robot/world.mjs.
 */
import './robot/hooks.mjs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, resolve } from 'node:path';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BLOCK = 500;

function options(argv) {
  const o = { city: 'spb', jobs: 2, share: 1, wanders: 40, seed: 'robot', walk: 0.15, out: '.shots/robot/report', top: 40, radius: 250, all: 0, close: 0 };
  for (const a of argv) {
    const m = /^--([a-z]+)=(.*)$/.exec(a);
    if (!m) throw new Error(`robot: cannot read "${a}"; see the head of scripts/robot.mjs`);
    o[m[1]] = typeof o[m[1]] === 'number' ? Number(m[2]) : m[2];
  }
  if (o.at) {
    const [x, z] = o.at.split(',').map(Number);
    o.box = [x - o.radius, z - o.radius, x + o.radius, z + o.radius];
  } else if (o.bbox) o.box = o.bbox.split(',').map(Number);
  return o;
}

if (isMainThread) await main();
else await work();

async function work() {
  const o = workerData;
  const { RobotWorld } = await import('./robot/world.mjs');
  const { Robot, lanesByBlock, runBlock, runSquares } = await import('./robot/walker.mjs');
  const world = await new RobotWorld({ root, id: o.city }).init();
  const nav = world.nav(!!o.all || o.close === 1);
  let blocks = lanesByBlock(nav, BLOCK);
  if (o.box) {
    const p = nav.createSample();
    const [x0, z0, x1, z1] = o.box;
    for (const [key, lanes] of blocks) {
      const kept = lanes.filter((l) => {
        nav.walk.sample(l << 1, nav.walk.length(l << 1) / 2, 0, p, 0);
        return p.x >= x0 && p.x <= x1 && p.z >= z0 && p.z <= z1;
      });
      if (kept.length) blocks.set(key, kept);
      else blocks.delete(key);
    }
  }
  if (o.first) parentPort.postMessage({ blocks: [...blocks.keys()] });
  parentPort.on('message', (key) => {
    if (!key) process.exit(0);
    const robot = new Robot(world, nav, { seed: o.seed, walkShare: o.walk });
    if (key === 'squares') runSquares(robot, 12);
    else runBlock(robot, key, blocks.get(key), o);
    if (o.close) for (const f of robot.found) f.ends = endsOf(nav, f);
    parentPort.postMessage({ done: key, found: robot.found, stats: robot.stats });
  });
  parentPort.postMessage({ ready: true });
}

/** The record of a way for `closeWays` (src/sim/nav/build.js), or null where the way itself is not the trouble. */
function endsOf(nav, f) {
  if ((f.kind !== 'blocked' && f.kind !== 'trap') || f.edge === undefined || f.cross) return null;
  const g = nav.streets;
  const a = g.edgeA[f.edge];
  const b = g.edgeB[f.edge];
  return [g.nodeX[a], -g.nodeZ[a], g.nodeX[b], -g.nodeZ[b]].map((v) => Math.round(v * 10) || 0).concat(f.side);
}

async function main() {
  const o = options(process.argv.slice(2));
  const t0 = performance.now();
  const { report } = await import('./robot/report.mjs');
  const found = [];
  const stats = { metres: 0, seconds: 0, steps: 0, lanes: 0, wanders: 0, blocks: 0 };
  let queue = null;
  let next = 0;
  let told = 0;
  const idle = [];
  await new Promise((done, fail) => {
    let alive = o.jobs;
    const give = (w) => {
      if (!queue) idle.push(w);
      else w.postMessage(next < queue.length ? queue[next++] : null);
    };
    for (let k = 0; k < o.jobs; k++) {
      const w = new Worker(fileURLToPath(import.meta.url), { workerData: { ...o, first: k === 0 }, argv: [] });
      w.on('error', fail);
      w.on('exit', () => --alive === 0 && done());
      w.on('message', (m) => {
        if (m.blocks) {
          // neighbours after each other, so that their tiles are used twice
          queue = m.blocks.map((b) => [b, ...b.split('_').map(Number)]).sort((a, b) => Math.floor(a[1] / 2) - Math.floor(b[1] / 2) || a[2] - b[2] || a[1] - b[1]).map((b) => b[0]);
          if (!o.box) queue.push('squares');
          if (o.part) {
            const [i, n] = o.part.split('/').map(Number);
            queue = queue.filter((_, q) => q % n === i - 1);
          }
          for (const x of idle.splice(0)) give(x);
          return;
        }
        if (m.done) {
          for (const f of m.found) found.push({ ...f, block: m.done });
          for (const s in m.stats) if (s in stats) stats[s] += m.stats[s];
          stats.blocks++;
          const s = (performance.now() - t0) / 1000;
          if (s - told > 20) {
            told = s;
            console.log(`  ${stats.blocks}/${queue.length} blocks, ${(stats.metres / 1000).toFixed(0)} km, ${found.length} notes, ${s.toFixed(0)} s`);
          }
        }
        give(w);
      });
    }
  });
  stats.wallSeconds = Math.round((performance.now() - t0) / 1000);
  if (o.close && !o.box && !o.part && o.share === 1) {
    const file = resolve(root, 'src/cities', o.city, 'closedWays.js');
    const { CLOSED_WAYS } = existsSync(file) ? await import(pathToFileURL(file).href) : { CLOSED_WAYS: [] };
    const kept = o.close === 2 ? Array.from({ length: CLOSED_WAYS.length / 5 }, (_, k) => CLOSED_WAYS.slice(5 * k, 5 * k + 5).join(', ')) : [];
    const rows = [...new Set([...kept, ...found.filter((f) => f.ends).map((f) => f.ends.join(', '))])].sort((a, b) => parseInt(a, 10) - parseInt(b, 10) || (a < b ? -1 : 1));
    writeFileSync(file, `/** Written by \`npm run robot -- --close=1\`; see \`closeWays\` in src/sim/nav/build.js. */\nexport const CLOSED_WAYS = [\n${rows.map((r) => `  ${r},\n`).join('')}];\n`);
    console.log(`${rows.length} closed ways: ${file}`);
  }
  const out = resolve(root, o.out);
  mkdirSync(dirname(out), { recursive: true });
  const before = o.compare ? JSON.parse(readFileSync(resolve(root, o.compare), 'utf8')) : null;
  const { origin } = JSON.parse(readFileSync(resolve(root, 'public/data', o.city, 'manifest.json'), 'utf8'));
  const r = report(found, stats, { origin, before, seed: o.seed });
  writeFileSync(`${out}.json`, JSON.stringify(r.json, null, 1));
  writeFileSync(`${out}.txt`, r.text(1e9));
  console.log(r.text(o.top));
  console.log(`${out}.txt  ${out}.json`);
}
