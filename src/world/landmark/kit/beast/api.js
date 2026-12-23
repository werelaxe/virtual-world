/**
 * The beasts of the sculpture kit as models call them: `lion`, `sphinx`, `griffin`, `eagle` (kit/sculpture.js
 * delegates here, so every model keeps calling `g.lion(...)`, `g.eagle(...)`). The carving is in the modules next
 * to this file: `cat.js` (the body of the big cat), `head.js` (its face), `mane.js`, `wing.js` (feathers),
 * `sphinx.js`, `eagle.js`, `mesh.js` (lofting helpers), `plinth.js` (carved plinths, called by the models directly);
 * `index.js` puts the beasts together.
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
 * A lion, `h` metres high at the withers when standing, facing +z; `total` instead of `h` sizes it by the height
 * to the crown of the head (`CROWN[pose]` times `h`). `pose`: `'stand'`, `'lie'` (couchant, the head up; `paws:
 * 'crossed'`), `'sit'` (on the haunches: Lion Bridge).
 *
 * Sides: the beast faces +z, so **+x is its left**. `ball`: `true` | `'R'` | `1` puts the ball under the forepaw
 * at +x, `'L'` | `-1` under the one at -x (standing or seated: the watch lions of the Palace Pier); `orb: false`
 * raises the paw and leaves the ball out (the returned `ball: { c, r }` says where it would be: a cub, a shield).
 * `turn` turns the head towards +x, `bow` lowers it (degrees; negative lifts it), `lean` leans the seated beast
 * forward. `tail`: +1 | -1 the side it lies to, `false` = none; `tailPath` = points of your own.
 *
 * Build: `girth` (the barrel), `brawn` (shoulders, forearms, paws), `headSize`, all factors about 1.
 * `mane`: `true` (full, in tiers of pointed locks), `'short'`, `'fringe'` (a ruff round the face: a lioness with
 * a collar), `'curls'` (rows of buns: the Chinese guardian lions; `curl` = their size in `h`, 0.085), `false`.
 * `volume` (how far the mane stands off, 1), `comb` (how far the locks fall to the sides and down behind the
 * face, 0.5; 0 = they stand round it like rays), `seed` varies the locks. `face`: `'classical'` (broad, knitted
 * brows), `'lioness'`, `'archaic'` (a flat mask with a short square muzzle). `open`: degrees the jaw drops
 * (`true` = 16; the teeth and the tongue are carved from 6 degrees).
 *
 * `detail`: `'low'` (about 2 000 triangles near), `'medium'` (about 6 900; the default for a beast of 0.6 m and
 * more), `'high'` (about 27 000: lids and a drilled pupil, teeth, locks with strands, toes with claws: only where
 * a walker comes close). The mid level takes about 1 100 whatever the detail, the far level 48.
 *
 * Returns key points in the current frame: `{ head, crown, mouth, nose, chin, withers, back, chest, ball, u }`:
 * `mouth` is where a chain or a cable leaves the teeth, `crown` where a lamp post stands on the head.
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
 * face on a long neck, a leaner body; the default is the pharaoh: a large head low between the shoulders),
 * `dress` (a material for headcloth and crown), `beard` (`true` | `'broken'`), `plain` (a cloth without
 * stripes), `flare` (half width of the cloth at its lower end, head units, 1.62), `cape` (over 1.09 = a veil
 * lying on the back), `uraeus: false`, `slim`, `tail` (+1 | -1), `detail` as `lion`.
 * Returns `{ crown, head, top, chest, u }` (`top` = the highest point, with the crown).
 * @param {import('../geo.js').Geo} g
 * @param {Object} [o]
 */
export function sphinx(g, o = {}) {
  return carvedSphinx(g, o);
}

/**
 * A winged lion sitting on its haunches: `h` = the height of the withers of the beast standing (or `total` to
 * the crown of the head); the wings (rows of flight feathers and coverts, raised and swept back) take the
 * material `wingMat`; `wing` (their length in `h`, 1.28), `splay`, `sweep`, `wingWide` and `wingLong` shape
 * them. Options and key points as `lion`, and `wingTips` (two points, mirrored).
 * @param {import('../geo.js').Geo} g
 * @param {Object} [o]
 */
export function griffin(g, o = {}) {
  return wingedLion(g, { h: 1.4, ...o });
}

/**
 * An eagle `h` metres high with spread wings, facing +z. `heads`: 1, 2 (the imperial eagle) or 3; `crown` (one
 * on each head and a larger one between them); `spread` (wing length in 0.9 h; 0 = none); `raise` (degrees);
 * `wings: 'half'` (half open, the feathers hanging); `sweep` (degrees they lean back);
 * `look: 'left' | 'right'` turns a single head; `regalia: false` leaves out the sceptre and the orb the
 * imperial eagle holds;
 * `on: 'globe' | 'wreath'` (it stands on one: the obelisks, Singer House; `top` then counts from the foot of the
 * globe); `relief` (a depth factor under 1: a flat eagle for a gable, a shield or a fence).
 * `detail`: `'tiny'` (about 200 triangles: the 136 eagles of a railing), `'low'` (600 to 1 050), `'medium'`
 * (2 100 to 2 900: feathers in rows), `'high'` (3 800 to 4 800); by size when not given (under 0.45 m `'tiny'`,
 * from 1.4 m `'medium'`, else `'low'`). The mid level draws the tiny eagle, the far level a box.
 * Returns `{ top, head, span, tips }`.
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
