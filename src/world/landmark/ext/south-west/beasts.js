/**
 * Sculpted beasts of the south-west bridges: the seated lions of Lion Bridge, the winged lions ("griffins") of
 * Bank Bridge and the couchant sphinxes of Egyptian Bridge (P. Sokolov, 1825–1826; docs/style/landmarks.md
 * §4.5). Pure and DOM-free like every model file.
 *
 * The carving lives in the landmark kit now (`kit/beast/`: a lofted and carved big cat with a face, a mane in
 * locks, paws with toes, wings in rows of feathers, the sphinx with its headcloth); the functions here keep
 * their names, options and returned points and delegate to it. Every creature sits on the origin of the current
 * frame (the top of its pedestal) and faces +z, in the current material (wings and head-dresses take the material
 * passed). Sizes are metres.
 *
 * Levels: near = the carved beast at the detail asked (`detail: 'high'` for the sculpture people photograph at
 * arm's length); mid = the same masses in about a twentieth of the triangles; far = a silhouette of a few boxes.
 */
import * as beasts from '../../kit/beast/api.js';

/**
 * A smooth body lofted over a spine. `spine`: `[{ p: [x, y, z], w, up, lo }]`, the half width `w` and the half
 * heights above (`up`) and below (`lo`) the spine of a section square to the spine; `h` stands for both. Both
 * ends are closed. `sq` (0..1) squares the sections a little (shoulders, hips).
 * @param {import('../../kit/geo.js').Geo} g
 * @param {{p: number[], w: number, up?: number, lo?: number, h?: number}[]} spine
 * @param {{samples?: number, ring?: number, sq?: number}} [o]
 */
export function body(g, spine, o = {}) {
  return beasts.body(g, spine, o);
}

/**
 * A lion sitting on its haunches, forelegs straight, head up and looking along +z: the lions of Lion Bridge and
 * (with `wingMat`) the winged lions of Bank Bridge. `h` = height to the crown of the head (default 2.1).
 * `turn`: degrees the head turns towards +x. `tail`: +1 curls the tail round the right flank, -1 the left.
 * `open`: `false` closes the mouth. `detail`, `mane`, `face`, `seed` and the rest: `lion` in kit/beast/api.js.
 * Returns `{ mouth, crown, head }` in the current frame (and `wingTips` for a winged lion).
 * @param {import('../../kit/geo.js').Geo} g
 * @param {{h?: number, turn?: number, tail?: number, open?: boolean, mane?: number|string|boolean, wingMat?: Object, detail?: string}} o
 */
export function seatedLion(g, o = {}) {
  return beasts.seatedLion(g, o);
}

/**
 * A feathered wing raised high and swept back, as on the winged lions of Bank Bridge: the arm, the flight
 * feathers fanning from it and rows of coverts over their roots. `side` +1 = the right wing (+x); `root` = the
 * shoulder; `len` = the reach of the wing.
 * @param {import('../../kit/geo.js').Geo} g
 * @param {{side: number, root: number[], len: number, u?: number, detail?: string}} o
 */
export function wing(g, o) {
  return beasts.wing(g, o);
}

/**
 * A couchant sphinx of the Egyptian Bridge: a lion's body lying on the plinth, forelegs stretched forward, the
 * chest raised, a woman's face framed by a head-cloth (nemes) with lappets on the chest, and a tall head-dress.
 * `l` = length from the rump to the forepaws (default 2.5); `dress` = material of head-cloth and crown (gilded).
 * Returns `{ crown }` (the top of the head-dress) and the other key points of `sphinx` in kit/beast/api.js.
 * @param {import('../../kit/geo.js').Geo} g
 * @param {{l?: number, dress?: Object, tail?: number, detail?: string}} o
 */
export function sphinx(g, o = {}) {
  return beasts.sphinx(g, { l: 2.5, style: 'empire', crown: 'tiara', ...o });
}
