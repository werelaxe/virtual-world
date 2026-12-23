/**
 * Sculpted statues in a landmark model: figures too fine for the kit, baked offline by scripts/pack-statue.mjs into
 * `<name>.near|lite|mid.vws` and `<name>.far.js` (format: sculptFormat.js; how to ship one: README.md section 11).
 *
 * A model file stays pure and synchronous. It says which files a level needs, and draws what it got:
 *
 *   export const sculpts = (q) => sculptFiles('ceres', q, (name) => new URL(`./sculpts/${name}.vws`, import.meta.url));
 *   export function build(k, env) {
 *     ...
 *     if (!drawSculpt(g, env, 'ceres', { far: ceresFar })) drawTheKitFigureInstead(g);
 *   }
 *
 * The bytes are read by `buildLandmark` (build.js) before `build` runs, or come with its arguments: in the browser the
 * landmark system fetches them on the main thread (sculptFiles.js), so a slow download never holds a worker. A file
 * that is missing, late or damaged only means that `drawSculpt` returns null (or draws a coarser level it has): the
 * model shows its kit figure, and the landmark system asks again later.
 */
import { decodeSculpt, fromBase64 } from './sculptFormat.js';
import { Finish } from './kit/figure/mesh.js';

/**
 * The level of a sculpt a build uses: the dense near level only from the "high" quality on.
 * @param {'near'|'mid'|'far'} lod @param {number} [quality] 0.5 low, 0.75 medium, 1 high, 1.4 ultra
 * @returns {'near'|'lite'|'mid'|'far'}
 */
export function sculptLevel(lod, quality = 1) {
  return lod === 'near' && !(quality >= 1) ? 'lite' : lod;
}

/**
 * @typedef {Object} SculptFile
 * @property {string} key `<name>.<level>` @property {string} name @property {string} level @property {URL} url
 */

/**
 * The files one level of a model needs (none at far: that level is in the code).
 * @param {string|string[]} names @param {{lod: string, quality?: number}} q
 * @param {(name: string) => URL} urlOf the address of `<name>.<level>`. Write it out in the model file, with the
 *   extension: new URL(`./sculpts/${name}.vws`, import.meta.url) is how the bundler finds the files
 * @returns {SculptFile[]}
 */
export function sculptFiles(names, q, urlOf) {
  const level = sculptLevel(q.lod, q.quality);
  if (level === 'far') return [];
  return [names].flat().map((name) => ({ key: `${name}.${level}`, name, level, url: urlOf(`${name}.${level}`) }));
}

/** Far levels by their text, not by name: two monuments may each have a `justice`. */
const inline = new Map();

/** The far level, from the text in the code; null when it is damaged. */
function farLevel(name, text) {
  if (!inline.has(text)) {
    let s = null;
    try {
      s = decodeSculpt(fromBase64(text));
    } catch (err) {
      console.warn(`[landmarks] ${name}.far.js:`, err && err.message ? err.message : err);
    }
    inline.set(text, s);
  }
  return inline.get(text);
}

/**
 * Draw a sculpted statue at the origin of the current frame of `g`, in its current material (marble, bronze): the
 * shade of the folds goes into the occlusion of the kit's statue finish, like the shade of the kit's own figures.
 * @param {import('./kit/geo.js').Geo} g its level (`g.lod`) decides which level is drawn
 * @param {Object} env the build environment (`env.sculpt`, build.js)
 * @param {string} name
 * @param {{far?: string, height?: number, brown?: boolean}} [o] `far`: the default export of `<name>.far.js`; `height`: metres of the
 *   figure with its slab, for the scale of the weathering (default: the height of the mesh); `brown`: bronze that is kept
 *   waxed, dark brown in the folds instead of green
 * @returns {{level: string, tris: number, bounds: number[]}|null} bounds `[x0, y0, z0, x1, y1, z1]` in the frame the
 *   statue was drawn in; null when there is nothing to draw and the model has to draw a figure of its own
 */
export function drawSculpt(g, env, name, o = {}) {
  const got = g.far ? null : env && env.sculpt ? env.sculpt(name) : null;
  const mesh = g.far ? o.far && farLevel(name, o.far) : got && got.mesh;
  if (!mesh) return null;
  const { pos, nrm, cav, idx, bounds } = mesh;
  const finish = new Finish(g, o.height || bounds[4] - bounds[1], true);
  finish.brown = !!o.brown;
  const first = g.nv;
  const p = [0, 0, 0], n = [0, 0, 0];
  for (let i = 0; i < mesh.count; i++) {
    for (let k = 0; k < 3; k++) {
      p[k] = pos[i * 3 + k];
      n[k] = nrm[i * 3 + k];
    }
    finish.vert(p, n, cav[i]);
  }
  for (let i = 0; i < idx.length; i += 3) g.tri(first + idx[i], first + idx[i + 1], first + idx[i + 2]);
  return { level: g.far ? 'far' : got.level, tris: mesh.triangles, bounds };
}
