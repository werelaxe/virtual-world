#!/usr/bin/env node
/**
 * One-command bundle: installs the dependencies if needed, builds the static site and packs it into a zip that
 * can be uploaded as is to S3 or any static host (all paths are relative).
 *
 *   npm run bundle                  # -> dist-bundle/virtual-world-spb.zip (+ the unpacked folder next to it)
 *   npm run bundle -- --serve       # same, then serves the result at http://localhost:8080/ to try it
 *   npm run bundle -- --no-zip      # only the folder dist-bundle/virtual-world-spb/
 *   npm run bundle -- --no-install  # skip the dependency check
 *   npm run bundle -- --port=9000   # port for --serve
 *
 * Needs only Node.js (^20.19 or >= 22.12, the same as Vite) and npm. The zip is made with the system `zip`
 * (macOS, Linux) or PowerShell's Compress-Archive (Windows). Uses no packages of its own, so it runs before
 * `npm install`. Messages are in Russian: this is for the owner.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync, createReadStream } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NAME = 'virtual-world-spb';
const OUT_DIR = path.join(ROOT, 'dist-bundle');
const FOLDER = path.join(OUT_DIR, NAME);
const ZIP = path.join(OUT_DIR, NAME + '.zip');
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

// ---- 3. Build
run(process.execPath, [path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'build'], 'Собираю сайт (vite build)…');
const DIST = path.join(ROOT, 'dist');
if (!existsSync(path.join(DIST, 'index.html'))) fail('сборка не создала dist/index.html');

// ---- 4. The bundle folder: the built site plus a README
rmSync(FOLDER, { recursive: true, force: true });
rmSync(ZIP, { force: true });
mkdirSync(OUT_DIR, { recursive: true });
cpSync(DIST, FOLDER, { recursive: true });
const total = sizeOf(FOLDER);
writeFileSync(path.join(FOLDER, 'README.txt'), `Виртуальный Петербург — статическая сборка.

Это обычный статический сайт: залейте содержимое этой папки (index.html, assets/, data/) в корень
бакета или в любую подпапку — все пути относительные. Сервер не нужен.

S3:
  aws s3 sync . s3://<бакет>/<папка>/ --exclude README.txt
  Включите Static website hosting (index document: index.html) или раздавайте через CloudFront.
  Файлы .vwz — это gzip внутри; загружайте их как есть, без Content-Encoding (приложение распакует само;
  если хостинг всё же распакует их, приложение это тоже переварит).

Локально: python3 -m http.server 8080 в этой папке, затем http://localhost:8080/
(открыть index.html двойным щелчком нельзя: браузер запрещает загрузку модулей и данных с file://).

Нужен браузер с WebGL2 (Chrome, Edge, Firefox, Safari 16.4+). Первая загрузка ~${Math.round(total / 1048576)} МБ.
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
say(`Папка для заливки как есть: ${FOLDER}`);

// ---- 6. Optional: serve the folder to try it right away
if (args.serve) {
  const port = Number(args.port) || 8080;
  const TYPES = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
    '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
    '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8',
  };
  createServer((req, res) => {
    let rel;
    try { rel = decodeURIComponent((req.url || '/').split('?')[0]); } catch { res.writeHead(400); res.end(); return; }
    const file = path.join(FOLDER, rel.endsWith('/') ? rel + 'index.html' : rel);
    if (!file.startsWith(FOLDER + path.sep) || !existsSync(file) || statSync(file).isDirectory()) {
      res.writeHead(404); res.end('not found'); return;
    }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
    createReadStream(file).pipe(res);
  }).listen(port, '127.0.0.1', () => say(`Открывайте http://localhost:${port}/ (Ctrl+C — остановить)`))
    .on('error', (e) => fail(`не удалось занять порт ${port}: ${e.message}. Попробуйте --port=9000`));
}
