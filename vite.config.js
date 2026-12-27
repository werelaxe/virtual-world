import { defineConfig } from 'vite';
import { landmarkStart } from './scripts/landmark-start.mjs';

// The site is hosted under a sub-path, so every URL in the build is relative (base './').
export default defineConfig({
  base: './',
  plugins: [landmarkStart()],
  server: {
    host: '127.0.0.1',
    // Scratch pictures, the Python environment and downloads: tens of thousands of files the site never reads. Watching
    // them made the start slow and ran into the system's limit of watched files.
    watch: { ignored: ['**/.shots/**', '**/.venv/**', '**/.cache/**', '**/dist/**', '**/dist-bundle/**'] },
  },
  preview: {
    host: '127.0.0.1',
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
  },
  worker: {
    // Module workers with code splitting: task modules are loaded on first use inside each worker.
    format: 'es',
  },
  optimizeDeps: {
    // three, earcut, postprocessing and n8ao are ES modules and are served as they are. Only clipper-lib is
    // CommonJS and needs pre-bundling. With discovery off the dev server never re-optimises (and reloads the
    // page) in the middle of a run, which keeps `npm run shot` deterministic and safe to run in parallel.
    noDiscovery: true,
    include: ['clipper-lib'],
  },
  test: {
    include: ['tests/**/*.test.js'],
    environment: 'node',
    // the tests stand in Petersburg unless they choose another city
    setupFiles: ['tests/setup.js'],
  },
});
