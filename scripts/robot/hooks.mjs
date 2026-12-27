/**
 * Lets plain node import the modules of `src/`: they are written for Vite, and `import.meta.glob` is the only thing
 * of it that node does not know. Import this file before anything from `src/` (vitest does not need it).
 */
import { registerHooks } from 'node:module';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, resolve, join } from 'node:path';

/** `import.meta.glob(pattern)` for patterns with `*` for whole or partial names: `{ path: () => import(path) }`. */
globalThis.__robotGlob = (from, pattern) => {
  const base = dirname(fileURLToPath(from));
  const out = {};
  const parts = pattern.split('/');
  const walk = (dir, rel, k) => {
    const part = parts[k];
    if (part === undefined) {
      try {
        if (!statSync(dir).isFile()) return;
      } catch {
        return; // `*/index.js` below a file, or a folder without one
      }
      out[rel.join('/')] = rel[rel.length - 1].endsWith('.json') ? async () => ({ default: JSON.parse(readFileSync(dir, 'utf8')) }) : () => import(pathToFileURL(dir).href);
      return;
    }
    if (!part.includes('*')) return walk(resolve(dir, part), [...rel, part], k + 1);
    const re = new RegExp(`^${part.replace(/[.]/g, '\\.').replace(/\*/g, '[^/]*')}$`);
    let names = [];
    try {
      names = readdirSync(dir);
    } catch {
      return;
    }
    for (const n of names.sort()) if (re.test(n)) walk(join(dir, n), [...rel, n], k + 1);
  };
  walk(base, [], 0);
  return out;
};

registerHooks({
  load(url, context, nextLoad) {
    const res = nextLoad(url, context);
    if (!url.includes('/src/') || !url.endsWith('.js') || !res.source) return res;
    const text = typeof res.source === 'string' ? res.source : Buffer.from(res.source).toString('utf8');
    if (!text.includes('import.meta.glob(')) return res;
    return { ...res, source: text.replaceAll('import.meta.glob(', 'globalThis.__robotGlob(import.meta.url, ') };
  },
});
