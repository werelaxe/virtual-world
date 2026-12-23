#!/usr/bin/env node
/**
 * From clay to the city: cast the parts of the chariot groups finely, write their recipes, pack the levels.
 *
 *   node scripts/chariots/bake.mjs [name ...] [--work=.cache/chariots] [--cast] [--pack] [--threads=3]
 *
 * Without names all of them; without --cast or --pack both. The dense casts and the rays stay in `--work` (not committed) so
 * that levels can be tuned with --pack alone. The levels go to `src/cities/spb/landmarks/chariots/sculpts/`, and the key points
 * of the horses (bits, the rings of the girth) into `points.js` beside them, for the reins the models draw.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { marks } from './lib/keep.js';

const K = {
  horse: { cell: 0.0185, levels: { near: 21000, lite: 8500, mid: 2000, far: 130 }, head: [0.3, 0.3, 0.3, 40], hand: 0 },
  lady: { cell: 0.0145, levels: { near: 30000, lite: 12000, mid: 4200, far: 170 }, head: [0.17, 0.17, 0.14, 24], hand: 0.035 },
  man: { cell: 0.0145, levels: { near: 24000, lite: 10000, mid: 3400, far: 130 }, head: [0.17, 0.17, 0.14, 20], hand: 0.035 },
  thing: { cell: 0.0155, levels: { near: 18000, lite: 8000, mid: 2600, far: 110 } },
};
/** The arch stands among the heaviest models of the city: its middle levels are the lightest. */
const STAFF_HORSE = { levels: { near: 21000, lite: 8500, mid: 760, far: 130 } };
/** name: [group, part, kind, title, overrides] */
export const PARTS = {
  'staff-inner': ['staff', 'inner', 'horse', 'Колесница Славы, арка Главного штаба: конь у дышла (С. Пименов, В. Демут-Малиновский, 1828)', STAFF_HORSE],
  'staff-middle': ['staff', 'middle', 'horse', 'Колесница Славы: средний конь', STAFF_HORSE],
  'staff-outer': ['staff', 'outer', 'horse', 'Колесница Славы: крайний конь', STAFF_HORSE],
  'staff-glory': ['staff', 'glory', 'lady', 'Колесница Славы: Слава с венком и штандартом', { levels: { near: 38000, lite: 15000, mid: 1250, far: 260 } }],
  'staff-car': ['staff', 'car', 'thing', 'Колесница Славы: кузов', { levels: { near: 11000, lite: 5000, mid: 560, far: 110 } }],
  'staff-leader-left': ['staff', 'leaderL', 'man', 'Колесница Славы: воин, ведущий крайнего коня, слева', { levels: { near: 19000, lite: 8000, mid: 700, far: 130 } }],
  'staff-leader-right': ['staff', 'leaderR', 'man', 'Колесница Славы: воин справа (в зеркале)', { levels: { near: 19000, lite: 8000, mid: 700, far: 130 } }],
  'staff-young': ['staff', 'young', 'man', 'Арка Главного штаба: молодой воин левого пилона', { levels: { near: 24000, lite: 10000, mid: 720, far: 130 } }],
  'staff-old': ['staff', 'old', 'man', 'Арка Главного штаба: старый воин правого пилона', { levels: { near: 24000, lite: 10000, mid: 720, far: 130 } }],
  'staff-trophy': ['staff', 'trophyA', 'thing', 'Арка Главного штаба: большая арматура', { levels: { near: 26000, lite: 11000, mid: 720, far: 120 }, cell: 0.014 }],
  'staff-spray': ['staff', 'trophyB', 'thing', 'Арка Главного штаба: арматура под капителями', { levels: { near: 9000, lite: 4500, mid: 380, far: 60 } }],
  'staff-leaning': ['staff', 'trophyC', 'thing', 'Арка Главного штаба: арматура над аркой со стороны двора', { levels: { near: 11000, lite: 5000, mid: 420, far: 64 } }],
  'staff-spandrel': ['staff', 'spandrel', 'thing', 'Арка Главного штаба: летящая Слава', { levels: { near: 20000, lite: 8500, mid: 700, far: 100 } }],
  'narva-inner': ['narva', 'inner', 'horse', 'Нарвские ворота: конь у дышла (П. Клодт, 1833)'],
  'narva-middle': ['narva', 'middle', 'horse', 'Нарвские ворота: средний конь (П. Клодт)'],
  'narva-outer': ['narva', 'outer', 'horse', 'Нарвские ворота: крайний конь (П. Клодт)'],
  'narva-victory': ['narva', 'victory', 'lady', 'Нарвские ворота: Победа (С. Пименов)', { levels: { near: 34000, lite: 14000, mid: 3400, far: 240 } }],
  'narva-car': ['narva', 'car', 'thing', 'Нарвские ворота: колесница', { levels: { near: 15000, lite: 7000, mid: 1700, far: 130 } }],
  'narva-warrior-a': ['narva', 'warriorA', 'man', 'Нарвские ворота: витязь с венком (С. Пименов, В. Демут-Малиновский)', { levels: { near: 27000, lite: 11000, mid: 1800, far: 100 } }],
  'narva-warrior-b': ['narva', 'warriorB', 'man', 'Нарвские ворота: витязь с саблей', { levels: { near: 27000, lite: 11000, mid: 1800, far: 100 } }],
  'narva-genius-a': ['narva', 'geniusA', 'lady', 'Нарвские ворота: гений аттика с копьём и венками', { levels: { near: 15000, lite: 7000, mid: 1400, far: 90 } }],
  'narva-genius-b': ['narva', 'geniusB', 'lady', 'Нарвские ворота: гений аттика с венком', { levels: { near: 15000, lite: 7000, mid: 1400, far: 90 } }],
  'narva-spandrel': ['narva', 'spandrel', 'thing', 'Нарвские ворота: Слава над архивольтом (И. Леппе)', { levels: { near: 12000, lite: 5500, mid: 1100, far: 70 } }],
  'apollo-inner': ['apollo', 'inner', 'horse', 'Квадрига Аполлона, Александринский театр: конь у дышла (С. Пименов, 1832)', { levels: { near: 28000, lite: 11000, mid: 2600, far: 170 } }],
  'apollo-outer': ['apollo', 'outer', 'horse', 'Квадрига Аполлона: крайний конь', { levels: { near: 28000, lite: 11000, mid: 2600, far: 170 } }],
  'apollo-apollo': ['apollo', 'apollo', 'man', 'Квадрига Аполлона: Аполлон с лирой и венком', { levels: { near: 40000, lite: 16000, mid: 3200, far: 240 } }],
  'apollo-car': ['apollo', 'car', 'thing', 'Квадрига Аполлона: колесница', { levels: { near: 24000, lite: 10000, mid: 2000, far: 150 } }],
  'apollo-youth': ['apollo', 'youth', 'man', 'Александринский театр: юноша в левой нише', { levels: { near: 26000, lite: 10500, mid: 1800, far: 90 } }],
  'apollo-erato': ['apollo', 'erato', 'lady', 'Александринский театр: муза с лирой в правой нише', { levels: { near: 26000, lite: 10500, mid: 1800, far: 90 } }],
  'apollo-glory': ['apollo', 'glory', 'thing', 'Александринский театр: летящая Слава на аттике', { levels: { near: 18000, lite: 7500, mid: 1300, far: 130 } }],
};

const args = {}, names = [];
for (const a of process.argv.slice(2)) { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); if (m) args[m[1]] = m[2] ?? true; else names.push(a); }
const ROOT = resolve(import.meta.dirname, '../..'), WORK = resolve(ROOT, String(args.work || '.cache/chariots')), OUT = resolve(ROOT, 'src/cities/spb/landmarks/chariots/sculpts'), all = !args.cast && !args.pack;
mkdirSync(WORK, { recursive: true }); mkdirSync(OUT, { recursive: true });
const run = (...a) => { const r = spawnSync(process.execPath, a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 }), t = (r.stdout + r.stderr).split('\n').filter((l) => l.trim() && !/of its reach away/.test(l)); console.log(t.slice(-14).join('\n')); return r.status === 0; };
const r3 = (v) => Math.round(v * 1000) / 1000;

for (const name of names.length ? names : Object.keys(PARTS)) {
  const [group, part, kind, title, more = {}] = PARTS[name], T = { ...K[kind], ...more }, dense = `${WORK}/${name}.vws`, t0 = Date.now();
  console.log(`== ${name}`);
  marks.length = 0;
  const mod = await import(new URL(`./groups/${group}.js`, import.meta.url).href), field = await mod.build({ part }), S = mod.SCALE?.[part] ?? 1;
  const seen = marks.slice(), log = console.log;
  if (all || args.cast) if (!run('scripts/chariots/cast.mjs', group, `--part=${part}`, `--out=${dense}`, `--cell=${args.cell || T.cell}`, `--threads=${args.threads || 3}`)) { log('   the cast failed'); continue; }
  if (!(all || args.pack)) continue;
  // the recipe: the size out of the cast, the regions out of the marks
  const { decodeSculpt } = await import('../../src/world/landmark/sculptFormat.js'), { gunzipSync } = await import('node:zlib');
  let raw = readFileSync(dense); if (raw[0] === 0x1f) raw = gunzipSync(raw);
  const m = decodeSculpt(new Uint8Array(raw)), b = m.bounds, regions = [];
  for (const q of seen) {
    if (!q.r || kind === 'thing') continue;
    const c = q.c.map((v) => v * S), r = q.r * S, box = [...c.map((v) => v - r), ...c.map((v) => v + r)].map(r3), hand = q.name.startsWith('hand'), n = (i) => (hand ? Math.round([T.levels.near, T.levels.lite][i] * (T.hand || 0)) : Math.round([T.levels.near, T.levels.lite, T.levels.mid][i] * T.head[i]));
    if (hand && !T.hand) continue;
    if (regions.some((o) => [0, 1, 2].every((i) => o.box[i] < box[i + 3] && o.box[i + 3] > box[i]))) continue;
    regions.push({ name: q.name, box, tris: hand ? { near: n(0), lite: n(1) } : { near: n(0), lite: n(1), mid: n(2), far: T.head[3] } });
  }
  const recipe = { name, title, source: `scripts/chariots/groups/${group}.js, part ${part} (node scripts/chariots/bake.mjs ${name})`, height: r3(b[4]), floor: 0, regions, levels: T.levels };
  writeFileSync(`${OUT}/${name}.sculpt.json`, `${JSON.stringify(recipe, null, 2)}\n`);
  if (kind === 'horse') { const f = `${OUT}/points.js`, P = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8').replace(/^[^{]*/, '').replace(/;\s*$/, '')) : {}; P[name] = Object.fromEntries(seen.filter((q) => !q.r).map((q) => [q.name, q.c.map(r3)])); writeFileSync(f, `/** Key points of the horses in their own frames, metres (written by scripts/chariots/bake.mjs): the ends of the bits, the rings of the girth. */\nexport default ${JSON.stringify(P)};\n`); }
  run('scripts/pack-statue.mjs', `${OUT}/${name}.sculpt.json`, `--source=${dense}`, `--cache=${WORK}/${name}.rays`);
  console.log(`   ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
