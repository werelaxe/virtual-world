# Виртуальный Петербург

Браузерный симулятор реального города в масштабе 1:1 по данным OpenStreetMap. Можно ходить, бегать, прыгать и
летать. Первый город — исторический центр Санкт-Петербурга.

## Собрать бандл (статический сайт для S3)

Нужны только [Node.js](https://nodejs.org) (20.19+ или 22.12+) и git.

```bash
git clone -b claude/peaceful-bardeen-r2qrds https://github.com/werelaxe/virtual-world.git
cd virtual-world
npm run bundle
```

Скрипт сам поставит зависимости (один раз), соберёт сайт и положит:

- `dist-bundle/virtual-world-spb.zip` — архив;
- `dist-bundle/virtual-world-spb/` — та же папка в распакованном виде, её можно заливать как есть
  (`aws s3 sync dist-bundle/virtual-world-spb s3://<бакет>/<папка>/`).

Все пути относительные, сервер не нужен. Подробности про S3 — в `README.txt` внутри бандла.

Обновить до свежей версии и пересобрать:

```bash
git pull && npm run bundle
```

Ключи:

- `npm run bundle -- --serve` — после сборки сразу открыть на http://localhost:8080/ (Ctrl+C — остановить);
- `npm run bundle -- --port=9000` — другой порт для `--serve`;
- `npm run bundle -- --no-zip` — только папка, без архива.

## Разработка

- `npm run dev` — сервер разработки Vite;
- `npm test` — тесты (vitest);
- `npm run check` — загрузка набора точек в браузере без ошибок;
- `npm run shot -- ...` — снимок экрана из командной строки (см. `CLAUDE.md`).

Устройство проекта, правила и стиль города описаны в `CLAUDE.md` и `docs/style/README.md`.
