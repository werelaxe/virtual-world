// The street census on the real baked city (src/sim/traffic/census.js): prints the table of life.md §3.4.
//   node tests/traffic.census.mjs [street ids, comma separated | all] [hours, comma separated | all] [--json=file] [--jobs=3]
// Not a vitest file (minutes of simulation); tests/traffic.census.test.js checks a few cells of it.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildNav } from '../src/sim/nav/build.js';
import { createNav } from '../src/sim/nav.js';
import { createProjection } from '../src/core/geo.js';
import { HOURS, measureStreet, formatCensus } from '../src/sim/traffic/census.js';
import { STREETS } from '../src/cities/spb/census.js';
import { useCity } from '../src/cities/index.js';

await useCity('spb');

const ROOT = fileURLToPath(new URL('..', import.meta.url));

export function loadCity() {
  const bytes = readFileSync(`${ROOT}public/data/spb/nav.vwz`);
  const text = bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes).toString('utf8') : bytes.toString('utf8');
  const city = JSON.parse(readFileSync(`${ROOT}cities/spb/city.json`, 'utf8'));
  const nav = createNav(buildNav(JSON.parse(text), { busLanes: (city.sim && city.sim.busLanes) || ['Невский проспект'] }));
  // the deck profiles of the bridges (the game collects them from the tiles as they load): without them a road
  // that passes under a bridge would lie in the cars on it
  const decks = new Map();
  for (const f of readdirSync(`${ROOT}public/data/spb/chunks`)) {
    if (!f.endsWith('.vwz')) continue;
    const chunk = JSON.parse(gunzipSync(readFileSync(`${ROOT}public/data/spb/chunks/${f}`)).toString('utf8'));
    for (const key in chunk.tiles || {}) {
      for (const b of (chunk.tiles[key] && chunk.tiles[key].bridges) || []) {
        if (b && b.id > 0 && b.ax && b.ax.length >= 4 && !decks.has(b.id)) decks.set(b.id, { id: b.id, ax: b.ax, L: b.L, rise: b.rise || 0, ramp: b.ramp || 0.5 });
      }
    }
  }
  nav.heights.addBridges([...decks.values()]);
  const proj = createProjection(city.origin.lat, city.origin.lon);
  const toWorld = (lat, lon) => {
    const p = proj.project(lat, lon);
    return { x: p.e, z: -p.n };
  };
  return { nav, toWorld, city };
}

const args = process.argv.slice(2);
const flag = (name, dflt) => {
  const a = args.find((x) => x.startsWith(`--${name}=`));
  return a ? a.slice(name.length + 3) : dflt;
};
const plain = args.filter((a) => !a.startsWith('--'));
const ids = plain[0] && plain[0] !== 'all' ? plain[0].split(',') : STREETS.map((s) => s.id);
const hours = plain[1] && plain[1] !== 'all' ? plain[1].split(',').map(Number) : HOURS;

if (process.send && process.env.CENSUS_WORKER) {
  // worker: measure the cells sent by the parent
  const { nav, toWorld } = loadCity();
  process.on('message', (m) => {
    if (m === 'end') process.exit(0);
    const street = STREETS.find((s) => s.id === m.id);
    const row = measureStreet(nav, street, m.hour, { toWorld, span: Number(flag('span', 300)), seed: Number(flag('seed', 5)), density: Number(flag('density', 1)) });
    process.send(row);
  });
  process.send('ready');
} else if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const cells = [];
  for (const id of ids) for (const hour of hours) cells.push({ id, hour });
  const jobs = Math.min(Number(flag('jobs', 3)), cells.length);
  const rows = [];
  let next = 0;
  let live = jobs;
  const t0 = Date.now();
  await new Promise((resolve) => {
    for (let j = 0; j < jobs; j++) {
      const w = fork(fileURLToPath(import.meta.url), args, { env: { ...process.env, CENSUS_WORKER: '1' } });
      const give = () => {
        if (next < cells.length) w.send(cells[next++]);
        else {
          w.send('end');
          if (--live === 0) resolve();
        }
      };
      w.on('message', (m) => {
        if (m !== 'ready') rows.push(m);
        give();
      });
    }
  });
  rows.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id) || hours.indexOf(a.hour) - hours.indexOf(b.hour));
  console.log(formatCensus(rows));
  const step = rows.reduce((s, r) => s + r.stepMs, 0) / rows.length;
  console.log(`mean step ${step.toFixed(3)} ms, ${rows.length} cells in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  const out = flag('json', '');
  if (out) writeFileSync(out, JSON.stringify(rows, null, 1));
}
