/**
 * Vite plugin: the start table of the landmarks (src/world/landmark/startFormat.js), made anew by every `vite build`
 * from the models of the working tree and shipped as `assets/start-<city>-<hash>.vws`. So the built site opens with one
 * file in place of the code of all models, and a table can never be older than its models.
 *
 * `import files from 'virtual:landmark-start'` gives `{[city]: url}`; in the development server, in the tests and when
 * the table cannot be made (a warning in the output of the build) it is empty, and the system loads the models itself.
 * (`.vws` like the baked statues: scripts/host-build.mjs turns it into JSON text for hosts that take no other files.)
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { createRunnableDevEnvironment, resolveConfig } from 'vite';

const ID = 'virtual:landmark-start';

/** Run `use` with a function that imports source files of the site in Node (globs and asset addresses as Vite makes them). */
async function withSources(root, use) {
  const config = await resolveConfig({ root, configFile: false, logLevel: 'error', environments: { inline: { consumer: 'server', dev: { moduleRunnerTransform: true }, resolve: { external: true } } } }, 'serve');
  const env = createRunnableDevEnvironment('inline', config, { runnerOptions: { hmr: { logger: false } }, hot: false });
  await env.init();
  try {
    return await use((file) => env.runner.import(path.join(root, file)));
  } finally {
    await env.close();
  }
}

export function landmarkStart() {
  let config = null;
  return {
    name: 'landmark-start',
    configResolved(c) {
      config = c;
    },
    resolveId(id) {
      return id === ID ? `\0${ID}` : null;
    },
    async load(id) {
      if (id !== `\0${ID}`) return null;
      if (config.command !== 'build') return 'export default {};';
      const { root, publicDir, logger } = config;
      const lines = [];
      for (const city of readdirSync(path.join(root, 'src/cities'))) {
        const manifest = path.join(publicDir, 'data', city, 'manifest.json');
        if (!existsSync(path.join(root, 'src/cities', city, 'landmarks')) || !existsSync(manifest)) continue;
        const t0 = Date.now();
        try {
          const { origin, curbHeight = 0.15, waterLevel = -2.6 } = JSON.parse(readFileSync(manifest, 'utf8'));
          const { table, bytes } = await withSources(root, async (load) => {
            const { bakeStart, encodeStart } = await load('src/world/landmark/bakeStart.js');
            const made = await bakeStart(city, { origin, curbHeight, waterLevel });
            return { table: made, bytes: encodeStart(made) };
          });
          const source = gzipSync(bytes, { level: 9 });
          const ref = this.emitFile({ type: 'asset', name: `start-${city}.vws`, source });
          lines.push(`${JSON.stringify(city)}: import.meta.ROLLUP_FILE_URL_${ref}`);
          logger.info(`landmarks of ${city}: ${table.models.length} models in the start table, ${Math.round(source.length / 1024)} kB, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
        } catch (err) {
          logger.warn(`landmarks of ${city}: no start table, the site will load every model at the start (${err && err.stack ? err.stack : err})`);
        }
      }
      return `export default {${lines.join(', ')}};`;
    },
  };
}
