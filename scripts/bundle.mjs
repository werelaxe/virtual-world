#!/usr/bin/env node
/**
 * One-command bundle: installs the dependencies if needed, builds the static site and packs it into a zip that
 * can be uploaded as is to S3 or any static host (all paths are relative).
 *
 *   npm run bundle                  # every city -> dist-bundle/virtual-world.zip (+ the unpacked folder next to it)
 *   npm run bundle -- --city=spb    # that city alone (or several: --city=spb,msk) -> dist-bundle/virtual-world-spb.zip
 *   npm run bundle -- --no-zip      # only the folder
 *   npm run bundle -- --no-install  # skip the dependency check
 *
 * Needs only Node.js (^20.19 or >= 22.12, the same as Vite) and npm. The zip is made with the system `zip`
 * (macOS, Linux) or PowerShell's Compress-Archive (Windows). Uses no packages of its own, so it runs before
 * `npm install`. Messages are in Russian: this is for the owner.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WIN = process.platform === 'win32';

const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const m = /^--([^=]+)(?:=(.*))?$/.exec(a);
  return m ? [m[1], m[2] ?? true] : [a, true];
}));

const t0 = Date.now();
const say = (s) => console.log(`\x1b[36m[bundle]\x1b[0m ${s}`);
const fail = (s) => { console.error(`\x1b[31m[bundle] ${s}\x1b[0m`); process.exit(1); };
const secs = () => ((Date.now() - t0) / 1000).toFixed(0) + ' с';

/** Runs a command in the repository, streaming its output. */
function run(cmd, cmdArgs, what) {
  say(what);
  const r = spawnSync(cmd, cmdArgs, { cwd: ROOT, stdio: 'inherit', shell: WIN });
  if (r.error) fail(`${what}: не удалось запустить ${cmd} (${r.error.message})`);
  if (r.status !== 0) fail(`${what}: ${cmd} завершился с кодом ${r.status}`);
}

function sizeOf(p) {
  const s = statSync(p);
  if (!s.isDirectory()) return s.size;
  let n = 0;
  for (const e of readdirSync(p)) n += sizeOf(path.join(p, e));
  return n;
}
const mb = (n) => (n / 1048576).toFixed(1) + ' МБ';

// ---- 0. Which cities: all of cities.json, or those asked for
const ALL = JSON.parse(readFileSync(path.join(ROOT, 'public/data/cities.json'), 'utf8'));
const wanted = typeof args.city === 'string' ? args.city.split(',').filter(Boolean) : ALL.map((c) => c.id);
for (const id of wanted) if (!ALL.some((c) => c.id === id)) fail(`нет такого города: ${id}. Есть: ${ALL.map((c) => c.id).join(', ')}`);
const CITIES = ALL.filter((c) => wanted.includes(c.id));
const NAME = ['virtual-world', ...(CITIES.length < ALL.length ? CITIES.map((c) => c.id) : [])].join('-');
const OUT_DIR = path.join(ROOT, 'dist-bundle');
const FOLDER = path.join(OUT_DIR, NAME);
const ZIP = path.join(OUT_DIR, NAME + '.zip');

// ---- 1. Node version (the same range Vite 8 needs)
{
  const [maj, min] = process.versions.node.split('.').map(Number);
  const ok = (maj === 20 && min >= 19) || (maj === 22 && min >= 12) || maj > 22;
  if (!ok) fail(`нужен Node.js ^20.19 или >= 22.12, а установлен ${process.versions.node}. Обновите Node (https://nodejs.org или nvm).`);
}

// ---- 2. Dependencies: install when node_modules is missing or older than the lockfile
if (!args['no-install']) {
  const marker = path.join(ROOT, 'node_modules', '.package-lock.json');
  const lock = path.join(ROOT, 'package-lock.json');
  const stale = !existsSync(path.join(ROOT, 'node_modules', 'vite')) || !existsSync(marker)
    || (existsSync(lock) && statSync(lock).mtimeMs > statSync(marker).mtimeMs);
  if (stale) run('npm', existsSync(lock) ? ['ci', '--no-audit', '--no-fund'] : ['install', '--no-audit', '--no-fund'], 'Ставлю зависимости (один раз)…');
  else say('Зависимости уже на месте.');
}

// ---- 3. The address index of the map search follows the baked chunks; then the build
for (const c of CITIES) run(process.execPath, [path.join(ROOT, 'scripts', 'addresses.mjs'), `--city=${c.id}`], `Сверяю указатель адресов с данными города (${c.name.ru})…`);
run(process.execPath, [path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'build'], 'Собираю сайт (vite build)…');
const DIST = path.join(ROOT, 'dist');
if (!existsSync(path.join(DIST, 'index.html'))) fail('сборка не создала dist/index.html');

// ---- 4. The bundle folder: the built site plus a README
rmSync(FOLDER, { recursive: true, force: true });
rmSync(ZIP, { force: true });
mkdirSync(OUT_DIR, { recursive: true });
cpSync(DIST, FOLDER, { recursive: true });
for (const c of ALL) if (!CITIES.includes(c)) rmSync(path.join(FOLDER, 'data', c.id), { recursive: true, force: true });
if (CITIES.length < ALL.length) writeFileSync(path.join(FOLDER, 'data/cities.json'), JSON.stringify(CITIES, null, 1) + '\n');
const total = sizeOf(FOLDER);
writeFileSync(path.join(FOLDER, 'README.txt'), `${CITIES.length === 1 && CITIES[0].id === 'spb' ? 'Виртуальный Петербург' : `Виртуальный мир: ${CITIES.map((c) => c.name.ru).join(', ')}`} — статическая сборка.

Это обычный статический сайт: залейте содержимое этой папки (index.html, assets/, cards/, data/) в корень
бакета или в любую подпапку — все пути относительные. Серверный код не нужен.

S3:
  aws s3 sync . s3://<бакет>/<папка>/ --exclude README.txt
  Включите Static website hosting (index document: index.html) или раздавайте через CloudFront.
  Файлы .vwz (данные города) и .vws (скульптуры, в assets/) — это gzip внутри; загружайте их как есть, без
  Content-Encoding (приложение распакует само; если хостинг всё же распакует их, приложение это тоже переварит).
  Если какой-то файл .vws не отдаётся, на месте скульптуры стоит более простая фигура; без assets/start-*.vws
  город открывается, но на старте загружает код всех памятников (сотни файлов).

Локально: python3 -m http.server 8080 в этой папке, затем http://localhost:8080/
(открыть index.html двойным щелчком нельзя: браузер запрещает загрузку модулей и данных с file://).

Нужен браузер с WebGL2 (Chrome, Edge, Firefox, Safari 16.4+). Вся папка — ${Math.round(total / 1048576)} МБ, но город
загружается по частям${CITIES.some((c) => c.first) ? `; первая загрузка: ${CITIES.filter((c) => c.first).map((c) => `${c.name.ru} — около ${Math.round(c.first / 1e6)} МБ`).join(', ')}` : ''}.
`);

// ---- 5. Zip
if (!args['no-zip']) {
  say('Упаковываю в zip…');
  let r;
  if (WIN) {
    r = spawnSync('powershell', ['-NoProfile', '-Command',
      `Compress-Archive -Path '${FOLDER.replace(/'/g, "''")}' -DestinationPath '${ZIP.replace(/'/g, "''")}' -Force`], { stdio: 'inherit' });
  } else {
    r = spawnSync('zip', ['-qr', '-X', NAME + '.zip', NAME], { cwd: OUT_DIR, stdio: 'inherit' });
  }
  if (r.error || r.status !== 0) {
    say(`zip не получился (${r.error ? r.error.message : 'код ' + r.status}); готовая папка: ${FOLDER}`);
  } else {
    say(`Готово за ${secs()}: ${ZIP} (${mb(statSync(ZIP).size)})`);
  }
} else {
  say(`Готово за ${secs()}: ${FOLDER} (${mb(total)})`);
}
