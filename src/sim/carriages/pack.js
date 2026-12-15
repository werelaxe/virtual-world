/**
 * Packing the carriage models into a float texture for the vertex-texture renderer (render.js VehicleBatch).
 * Pure (runs in a worker).
 */
import { VSTRIDE, deindex } from './mesh.js';

/** Width of the geometry texture, texels. */
export const GEO_W = 2048;

/**
 * Pack vehicle models into one float texture: 4 texels per triangle corner (position + part, normal + region,
 * a1 a2 a3 b1, group ao), every type from its own row.
 * @param {{vertices: Float32Array, indices: ArrayLike<number>}[]} models per type
 * @returns {{data: Float32Array, width: number, height: number, rows: number[], counts: number[], max: number}}
 */
export function packVehiclesData(models) {
  const corners = models.map((m) => deindex(m));
  const counts = corners.map((c) => c.length / VSTRIDE);
  const rows = [];
  let texels = 0;
  for (const n of counts) {
    rows.push(texels);
    texels += Math.ceil((n * 4) / GEO_W) * GEO_W;
  }
  const height = Math.max(1, texels / GEO_W);
  const data = new Float32Array(GEO_W * height * 4);
  corners.forEach((c, t) => {
    const n = counts[t];
    let o = rows[t] * 4;
    for (let i = 0; i < n; i++) {
      const v = i * VSTRIDE;
      data[o] = c[v];
      data[o + 1] = c[v + 1];
      data[o + 2] = c[v + 2];
      data[o + 3] = c[v + 6];
      data[o + 4] = c[v + 3];
      data[o + 5] = c[v + 4];
      data[o + 6] = c[v + 5];
      data[o + 7] = c[v + 10];
      data[o + 8] = c[v + 7];
      data[o + 9] = c[v + 8];
      data[o + 10] = c[v + 9];
      data[o + 11] = c[v + 11];
      data[o + 12] = c[v + 12];
      data[o + 13] = c[v + 13];
      data[o + 14] = 0;
      data[o + 15] = 0;
      o += 16;
    }
  });
  return { data, width: GEO_W, height, rows, counts, max: Math.max(...counts) };
}

