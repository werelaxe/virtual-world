/** Worker tasks of the soft shade of the houses (src/render/sky/skylight.js); the arithmetic is in skyfield.js. */
import { rasterSolids, skyField } from '../../render/sky/skyfield.js';

/** The height map of one tile or landmark. @returns {import('../../render/sky/skyfield.js').SolidRaster|null} */
export function raster(set) {
  return rasterSolids(set);
}

/** The field of a window. @returns {{data: Uint8Array, ms: number}} */
export function field(args) {
  const t = performance.now();
  const data = skyField(args);
  return { data, ms: performance.now() - t };
}
