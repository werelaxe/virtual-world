/**
 * Церера (ЛС-24), by the Гербовый fountain. The 191 × 70 × 43 cm marble includes its slab.
 * All levels come from the same sculpture, with the original normals and baked shading in the folds.
 * See scripts/pack-ceres.mjs for the bake and statues.js for the references.
 */
import { M } from '../../../../../world/landmark/mats.js';

const levels = {
  near: new URL('./near.bin', import.meta.url),
  mid: new URL('./mid.bin', import.meta.url),
  far: new URL('./far.bin', import.meta.url),
};

// Only the requested level is read, in the landmark worker. Node builds use the same files.
async function readLevel(url) {
  if (import.meta.env?.SSR !== false && url.protocol === 'file:') {
    const { readFile } = await import('node:fs/promises');
    return new Response(await readFile(url));
  }
  const response = await fetch(url);
  if (!response.ok) throw Error(`Ceres: ${response.status} loading ${url}`);
  return response;
}

/** Append the summer figure to the pedestal in its local frame. */
export async function ceres(g) {
  const response = await readLevel(levels[g.lod]);
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
  const data = await new Response(stream).arrayBuffer();
  const count = new Uint32Array(data, 0, 1)[0];
  if (count === 0 || data.byteLength <= 4 + count * 12 || (data.byteLength - 4) % 12) {
    throw Error(`Invalid Ceres mesh for ${g.lod}`);
  }
  const xyz = new Int16Array(data, 4, count * 3);
  const normals = new Int8Array(data, 4 + count * 6, count * 3);
  const color = new Uint8Array(data, 4 + count * 9, count * 3);
  const delta = new Int32Array(data, 4 + count * 12);
  const start = g.nv;
  const mat = { rgb: [0, 0, 0] };
  for (let i = 0; i < xyz.length; i += 3) {
    mat.rgb[0] = color[i];
    mat.rgb[1] = color[i + 1];
    mat.rgb[2] = color[i + 2];
    g.mat(mat);
    g.vert(xyz[i] / 16384, xyz[i + 1] / 16384, xyz[i + 2] / 16384,
      normals[i] / 127, normals[i + 1] / 127, normals[i + 2] / 127);
  }
  let index = start;
  for (let i = 0; i < delta.length; i += 3) {
    const a = index + delta[i], b = a + delta[i + 1];
    index = b + delta[i + 2];
    g.tri(a, b, index);
  }
}

function flower(g, x, y, z, r) {
  g.push().at(x, y, z);
  g.ball({ rx: r * 0.86, ry: r * 0.86, rz: r * 0.6, segments: 8, rings: 4 });
  if (g.near) {
    for (let i = 0; i < 6; i++) {
      g.push().rotZ(i * 60 + y);
      g.ball({ x: r * 0.58, z: r * 0.56, rx: r * 0.5, ry: r * 0.32, rz: r * 0.22, segments: 10, rings: 6 });
      g.pop();
    }
    g.ball({ z: r * 0.72, r: r * 0.29, segments: 12, rings: 6 });
  }
  g.pop();
}

/** Stepped pedestal in mm, proportions estimated from the frontal garden photograph. */
export function festoonPedestal(g, h) {
  g.push().mat(M.marbleOf('#D8C1AC')).flood(0.5);
  const profile = g.near ? [
    [319, 0], [319, 196], [310, 207], [304, 207], [304, 294], [291, 303],
    [272, 310], [264, 331], [252, 339], [252, 349], [239, 354],
    [239, 725], [248, 730], [248, 743], [258, 747], [263, 759],
    [278, 769], [278, 780], [305, 788], [305, 802], [274, 829], [260, 838],
    [260, 847], [238, 888], [238, 900], [0, 900],
  ] : [[319, 0], [319, 295], [239, 353], [239, 740], [305, 789], [305, 805], [238, 900], [0, 900]];
  g.scale(0.001, h / 900, 0.001);
  g.lathe({ profile: profile.map(([a, y]) => [a * Math.SQRT2, y]), sides: 4, crease: 18 });
  if (!g.far) {
    g.at(0, 0, 239);
    for (const sign of [-1, 1]) {
      g.push().scale(sign, 1, 1);
      g.ball({ x: 178, y: 650, z: 6, r: 20, segments: g.seg(12, 6), rings: g.seg(6, 3) });
      g.tube({ path: [[174, 646, 9], [152, 568, 9], [108, 509, 18], [0, 483, 17]], radii: [6, 10, 24, 34] });
      g.tube({ path: [[175, 645, 4], [192, 603, 3], [204, 557, 6]], radii: [6, 9, 8] });
      g.tube({ path: [[172, 645, 6], [137, 624, 6], [113, 592, 4]], radii: [5, 9, 6] });
      flower(g, 109, 520, 29, 29);
      flower(g, 70, 461, 32, 28);
      flower(g, 56, 515, 35, 32);
      g.pop();
    }
    flower(g, 0, 481, 47, 42);
  }
  g.pop();
  return h;
}
