/**
 * The beasts of the sculpture kit as models call them: `lion`, `sphinx`, `griffin`, `eagle` (kit/sculpture.js
 * delegates here, so every model keeps calling `g.lion(...)`, `g.eagle(...)`). The carving is in the modules next
 * to this file: `cat.js` (the body of the big cat), `head.js` (its face), `mane.js`, `wing.js` (feathers),
 * `sphinx.js`, `eagle.js`, `mesh.js` (lofting helpers); `index.js` puts the beasts together.
 *
 * Every beast stands on the origin of the current frame and faces +z, in the current material. Sizes are metres.
 */
import { bigCat, wingedLion, CROWN } from './index.js';
import { sphinx as carvedSphinx } from './sphinx.js';
import { eagle as carvedEagle } from './eagle.js';
import { wing as featherWing } from './wing.js';
import { Finish, Loft, grid } from './mesh.js';

export { bigCat, wingedLion, CROWN };

/**
 * A lion, `h` metres high at the withers when standing, facing +z. `pose`: `'stand'` (add `ball: true` | `'L'` |
 * `'R'` for a forepaw on a ball: the watch lions of the Palace Pier), `'lie'` (couchant, the head up; `paws:
 * 'crossed'`), `'sit'` (on the haunches: Lion Bridge). `total` instead of `h` sizes it by the height to the crown
 * of the head.
 *
 * `detail`: `'low'` (about 1 600 triangles near), `'medium'` (the default for a beast of 0.6 m and more), `'high'`
 * (the lions people sit on: a carved face with lids and teeth, a mane in locks with strands, toes with claws).
 * `mane`: `true` (full), `'short'`, `'fringe'`, `'curls'`, `false` (a lioness). `face`: `'classical'`,
 * `'lioness'`, `'archaic'`. `open`: degrees the jaw drops (`true` = 16). `turn`, `bow`: the head turned towards +x
 * and lowered, degrees. `tail`: +1 | -1, the side it lies to. `seed` varies the locks.
 *
 * Returns key points in the current frame: `{ head, crown, mouth, nose, chin, withers, back, chest, u }`.
 * @param {import('../geo.js').Geo} g
 * @param {Object} [o]
 */
export function lion(g, o = {}) {
  return bigCat(g, o);
}

/**
 * A sphinx `l` metres long from the rump to the forepaws, lying on the origin and facing +z: a lion's body, a
 * human head in the striped headcloth. `crown: true` = the double crown (the sphinxes of Amenhotep III on the
 * University Embankment), `'tiara'` = the gilded head-dress of the Empire sphinxes. `style: 'empire'` (a woman's
 * face, a leaner body), `dress` (a material for headcloth and crown), `beard` (`true` | `'broken'`), `tail`,
 * `detail`. Returns `{ crown, head, top, chest, u }`.
 * @param {import('../geo.js').Geo} g
 * @param {Object} [o]
 */
export function sphinx(g, o = {}) {
  return carvedSphinx(g, o);
}

/**
 * A winged lion sitting on its haunches: `h` = the height of the withers of the beast standing (or `total` to
 * the crown of the head); the wings take the material `wingMat`. Options and key points as `lion`, and
 * `wingTips`.
 * @param {import('../geo.js').Geo} g
 * @param {Object} [o]
 */
export function griffin(g, o = {}) {
  return wingedLion(g, { h: 1.4, ...o });
}

/**
 * An eagle `h` metres high with spread wings, facing +z. `heads`: 1, 2 (the imperial eagle) or 3; `crown`;
 * `spread` (wing length in 0.9 h; 0 = none); `raise` (degrees); `on: 'globe' | 'wreath'`; `relief` (a depth
 * factor: a flat eagle for a gable or a fence); `detail`: `'tiny'` | `'low'` | `'medium'` | `'high'` (by size
 * when not given: under 0.45 m about a hundred triangles). Returns `{ top, head, span, tips }`.
 * @param {import('../geo.js').Geo} g
 * @param {Object} [o]
 */
export function eagle(g, o = {}) {
  return carvedEagle(g, o);
}

/**
 * A lion sitting on its haunches, `h` metres high to the crown of the head (2.1), the head turned `turn` degrees
 * towards +x, the tail round the flank `tail` (+1 | -1): the lions of Lion Bridge; with `wingMat` the winged
 * lions of Bank Bridge. Returns `{ mouth, crown, head }` and the rest of the key points.
 * @param {import('../geo.js').Geo} g
 * @param {Object} [o]
 */
export function seatedLion(g, o = {}) {
  const base = { ...o, pose: 'sit', total: o.h || 2.1, h: undefined, open: o.open === false ? 0 : o.open === true || o.open === undefined ? 16 : o.open };
  // the old option: a number = how full the mane is
  if (typeof o.mane === 'number') {
    base.mane = true;
    base.volume = o.mane;
  }
  if (o.wingMat) {
    if (base.mane === undefined) base.mane = 'fringe';
    return wingedLion(g, base);
  }
  return bigCat(g, base);
}

/**
 * One feathered wing raised and swept back: `side` (+1 = the right wing, +x), `root` (the shoulder), `len`.
 * @param {import('../geo.js').Geo} g
 * @param {{side: number, root: number[], len: number, u?: number, detail?: string}} o
 */
export function wing(g, o) {
  const s = o.side || 1;
  const r = g.far ? -1 : g.mid ? 0 : o.detail === 'high' ? 3 : 2;
  const arm = [s * 0.24, 0.93, -0.27];
  return featherWing(g, new Finish(g, o.len, false), { root: o.root, len: o.len, arm, fan: [s * 0.12, -0.25, -1], shape: 'raised', r, curl: -s * 0.06 });
}

/**
 * A smooth body lofted over a spine: `spine` = `[{ p, w, up, lo }]` (`h` stands for both `up` and `lo`), the half
 * width and the half heights above and below the spine of a section square to it; both ends closed. `samples`,
 * `ring`: the grid; `sq` squares the sections a little.
 * @param {import('../geo.js').Geo} g
 * @param {{p: number[], w: number, up?: number, lo?: number, h?: number}[]} spine
 * @param {{samples?: number, ring?: number, sq?: number}} [o]
 */
export function body(g, spine, o = {}) {
  const loft = new Loft(spine.map((s) => ({ p: s.p, w: s.w, up: s.up === undefined ? s.h : s.up, lo: s.lo === undefined ? s.h : s.lo, e: 1 - 0.5 * (o.sq || 0) })));
  const { rows } = loft.rows({ ns: o.samples || g.seg(22, 8, 5), nphi: o.ring || g.seg(16, 8, 6), capStart: true, capEnd: true });
  grid(g, new Finish(g, 1, false), rows, { closed: true, flip: true });
  return loft;
}
