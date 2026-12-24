/**
 * Летний сад: how each of the 91 positions is carved, one entry per record of the dossier (`statues.js`, same
 * index): the figure's pose, dress, hair and attributes, the pedestal, read off the dossier text and the reference
 * photographs. The model (statuary.js) turns them into kit calls (`kit/figure`) and the extras of carving.js.
 *
 * Statue (`k: 's'`): `f` female, `h` height of the marble with its own plinth (dossier), `pl` the plinth
 * ('sq' | 'oct'), `robe` ('none' | 'long' | 'short'), `mantle` (kit), `cloak` (kit), `wrap` (carving.hipWrap),
 * `fall` (carving.backFall: the end of the sash behind the legs), `leaves` (carving.leafSkirt), `strap` ('L' | 'R'), `belt`, `hair`, `beard`, `hd` (kit headdress), `head` (carving.headItem list), `build`,
 * `pose` (kit pose: arms `[raise, out, elbow]`), `holdR` / `holdL` (kit attributes), `itemR` / `itemL`
 * (carving.handItem), `support` (kit stump or column), `place` (carving.placeItem list: `[type, side, opts]`),
 * `ped` (pedestal: `[type, height]`, type die | carved | granite | drum | low | high | vase), `carve` (the
 * relief on a carved die: rosette, swag, garland, shell, spray, spray-left, fruit), `sculpt` (the name of its baked files in
 * `sculpts/`: they replace the figure, its dress, attributes and slab, but not the pedestal; the rest of the spec is
 * the kit figure drawn when a file cannot be had).
 * Bust (`k: 'b'`): `h`, `f`, `hair`, `beard`, `hd`, `head`, `chest` (carving.chestItem list), `drape` ('L' |
 * 'R'), `clothed` (true | 'coat'), `look`, `bow`, `sx` (breadth), `ped` ('block' | 'pillar' | 'granite'), `sculpt` as for a statue
 * (the cut-off breast and the head, without the socle), `socle` (socle.js: the white waisted socle measured on the museum photograph,
 * `text` the name cut into its plinth; false: the bust stands on the block itself; left out: the kit's socle), `cap` the top of the granite block under a measured
 * socle ('roll' | 'step' | 'slope', statuary.js CAPS; left out: by turns), `flutes` the slender fluted pillar with a stepped slab.
 * Group (`k: 'g'`) and vase (`k: 'v'`): drawn by their own functions in statuary.js.
 *
 * The dossier's arm angles (`raise`, `fwd` 0 = out to the side .. 90 = forward .. more = across the body,
 * `elbow`) become the kit's `[raise, 90 - fwd, elbow]` (`A`), a head yaw to the figure's own right becomes a
 * negative kit `look`.
 */

/** Dossier arm angles to a kit arm. */
const A = (raise, fwd, elbow) => [raise, 90 - fwd, elbow];
/** The weight on the right (`'R'`) or left leg: the other knee bends forward (contrapposto). */
const W = (side, knee = 36, fwd = 19) => (side === 'R' ? { legR: [0, 3, 3], legL: [fwd, knee, 5] } : { legL: [0, 3, 3], legR: [fwd, knee, 5] });
/** A hand laid on the breast. */
const breast = (side) => ({ to: [side === 'R' ? -0.012 : 0.012, 0.735, 0.1], pole: [side === 'R' ? -0.7 : 0.7, -0.6, -0.2], hand: 'breast' });
/** A hand on the hip, the elbow out (akimbo). */
const akimbo = (side) => ({ to: [side === 'R' ? -0.1 : 0.1, 0.545, 0.012], pole: [side === 'R' ? -1 : 1, 0.25, -0.35], hand: 'flat' });
/** The forearm across the waist, the hand at the other side. */
const waist = (side) => ({ to: [side === 'R' ? 0.035 : -0.035, 0.6, 0.105], pole: [side === 'R' ? -0.7 : 0.7, -0.7, 0], hand: 'hold' });
/**
 * The sash of a half-nude allegory: one deep-folded mantle wound round the hips, the flesh above it and the lower legs bare
 * (the museum photographs: nearly every statue of the garden wears it so). `side` 'L' | 'R' where it is gathered and hangs
 * lowest, its folds sweeping down to that side. `top` the height of its roll in the middle, `slant` how much higher the roll
 * lies on that side, `lo` / `hi` the hem there and at the other side, `at` where the hem is lowest (radians from the front),
 * `end` how far down a bunched end hangs behind that hip (figure heights; none by default: the sheet that falls to the slab
 * behind the legs is `fall` of the statue, carving.backFall), `vol`, `cling`, `folds`, `twist`,
 * `deep` as in the kit.
 */
const sash = (side, { top = 0.55, slant = 0.045, lo = 0.2, hi = 0.36, at = 1.0, end = false, vol = 1.1, cling = 0.55, folds = 12, twist = 2.3, deep = 1, casc = 2.2 } = {}) => ({
  over: side, folds, deep, cascade: end !== false, cascadeTo: end === false ? undefined : end,
  wrap: { kind: 'skirt', off: true, s0: 0, path: [2.7, 1.75, 1.05, 0.4, -0.4, -1.2, -2.0, -2.9].map((a) => [a, top + slant * Math.cos(a - 1.5)]), hem: lo, slant: hi - lo, rise: 0.04, vol, casc: [casc, top + slant * Math.cos(casc - 1.5)], twist, low: at, cling, folds },
});
/** Head: dossier yaw (to the own right > 0) and tilt (bowed > 0). */
const head = (yaw, tilt) => ({ look: -yaw, bow: tilt });

/** @type {Object<number, Object>} */
export const SPECS = {
  // ------------------------------------------------------------------------------- the south end of the main alley
  0: { k: 's', h: 2.24, pl: 'sq', robe: 'none', cloak: { to: 0.42 }, hair: 'curls', head: ['topknot'], build: 'heroic', sandals: true,
    pose: { ...W('R'), legL: [-14, 22, 6], armR: A(30, 0, 10), armL: A(90, 10, 10), ...head(-60, 0) }, itemL: ['drape', { at: 0.5, drop: 0.45 }],
    place: [['trunk', -1, { at: [-0.16, -0.06], h: 0.4 }]], snake: true, ped: ['drum', 1.5] },
  1: { k: 's', f: 1, h: 2.26, pl: 'sq', robe: 'short', hem: 0.3, strap: 'R', hair: 'bun', head: ['crescent'], sandals: true,
    pose: { ...W('R'), legL: [-14, 20, 5], armR: { to: [0.03, 0.6, 0.15], pole: [-0.9, -0.35, -0.1], hand: 'hold' }, armL: A(15, 10, 20), ...head(30, 0) }, itemL: ['bow', { h: 0.3 }],
    place: [['trunk', 1, { at: [0.17, -0.05], h: 0.36 }]], ped: ['drum', 0.6] },
  2: { k: 'b', h: 0.81, beard: 'short', hd: 'helmet', head: ['plumes'], drape: 'L', look: 25, ped: 'granite' },
  3: { k: 'b', f: 1, h: 0.66, hair: 'bun', hd: 'cap', chest: ['boss'], drape: 'L', bow: -20, sx: 0.92, ped: 'block' },
  4: { k: 'v', ped: ['vase', 0.9] },
  5: { k: 'b', f: 1, h: 0.61, hair: 'curls', head: ['jewel'], drape: 'L', clothed: true, sx: 1.18, ped: 'block' },
  6: { k: 's', h: 2.0, pl: 'sq', robe: 'none', mantle: sash('L', { top: 0.54, lo: 0.2, hi: 0.42, at: 1.2 }), cloak: { style: 'shoulder', side: 'R', to: 0.42 }, hair: 'long', beard: 'long', head: ['star'],
    pose: { ...W('R'), armR: A(10, 0, 10), armL: breast('L'), ...head(-35, 18) }, place: [['crag', 1, { h: 0.33, at: [0.01, -0.065] }], ['crag', -1, { h: 0.19, w: 0.038, at: [-0.115, -0.015], blooms: 1, br: 0.03, seed: 3 }], ['crag', 1, { h: 0.27, w: 0.034, at: [0.115, -0.03], blooms: 2, br: 0.024, seed: 5 }]], ped: ['carved', 0.9], carve: 'rosette' },
  7: { k: 's', f: 1, h: 2.05, pl: 'oct', robe: 'none', mantle: sash('L', { lo: 0.16, hi: 0.47, at: 1.45 }), cloak: { to: 0.02 }, hair: 'bun', hd: 'veil', head: ['lilies'],
    pose: { ...W('L'), armR: { to: [-0.074, 0.9, 0.07], pole: [-0.8, -0.8, 0.1], hand: 'open' }, armL: { to: [0.05, 0.6, 0.11], pole: [0.8, -0.6, -0.2], hand: 'hold' }, ...head(-25, 20) }, place: [['owl', -1, { at: [-0.095, 0.03] }]], ped: ['carved', 0.9], carve: 'rosette' },
  8: { k: 'b', f: 1, h: 0.685, hair: 'bun', drape: 'L', clothed: true, look: -10, ped: 'block' },
  9: { k: 'b', h: 0.55, sculpt: 'bacchus', socle: { h: 0.156, w: 0.162, plinth: 0.22, cap: 0.745, waist: 0.48 }, cap: 'roll', hair: 'curls', hd: 'wreath', head: ['flower'], drape: 'L', look: 25, ped: 'block' },
  10: { k: 'b', f: 1, h: 0.58, hd: 'cap', head: ['turban'], drape: 'R', clothed: true, look: -25, sx: 1.15, ped: 'block' },
  11: { k: 'v', ped: ['vase', 0.9] },
  12: { k: 'b', h: 0.63, hair: 'curls', head: ['wig'], chest: ['jabot'], clothed: true, drape: 'L', ped: 'block' },
  13: { k: 'b', h: 0.76, sculpt: 'apollo', socle: { h: 0.197, w: 0.208, plinth: 0.25, cap: 0.78, waist: 0.62, text: 'APOLLO' }, cap: 'roll', hair: 'long', hd: 'wreath', head: ['rays'], drape: 'L', ped: 'block' },
  14: { k: 'b', sculpt: 'laurel', socle: { h: 0.2, w: 0.254, plinth: 0.27, cap: 0.77, waist: 0.55 }, cap: 'roll', h: 0.76, hair: 'curls', hd: 'wreath', drape: 'R', look: 40, bow: -15, ped: 'block' },
  15: { k: 'b', f: 1, h: 0.685, hair: 'curls', chest: ['necklace'], drape: 'L', look: -10, ped: 'block' },
  16: { k: 'b', f: 1, h: 0.72, hair: 'curls', head: ['topknot'], drape: 'L', clothed: true, ped: 'block' },
  // ----------------------------------------------------------------------------- the east alley, the south end
  17: { k: 's', f: 1, h: 1.93, pl: 'sq', robe: 'none', mantle: sash('L', { top: 0.52, slant: 0.02, lo: 0.2, hi: 0.46, at: 1.6 }), fall: { side: 'L', x: 0.05 }, hair: 'curls', head: ['topknot'], sandals: true,
    pose: { ...W('R'), armR: A(20, 20, 30), armL: A(25, 30, 90), ...head(10, 0) }, ped: ['low', 0.5] },
  18: { k: 's', f: 1, h: 1.98, pl: 'sq', robe: 'none', mantle: sash('L', { top: 0.53, lo: 0.27, hi: 0.34 }), hair: 'curls', head: ['topknot'],
    pose: { legL: [0, 0, 3], legR: [-12, 32, 6], weight: 'L', armR: { to: [-0.055, 0.63, 0.14], pole: [-0.9, -0.5, -0.2], hand: 'hold' }, armL: { to: [0.125, 0.575, 0.135], pole: [0.8, -0.7, -0.2], hand: 'hold' }, ...head(18, 10) }, holdL: 'lyre',
    place: [['trunk', 1, { at: [0.16, -0.05], h: 0.32 }]], ped: ['die', 1.2] },
  19: { k: 'b', h: 0.66, hair: 'short', drape: 'R', look: 25, ped: 'block' },
  20: { k: 'b', h: 0.75, hair: 'curls', beard: 'long', hd: 'crown', drape: 'L', look: 25, ped: 'block' },
  21: { k: 'b', f: 1, h: 0.72, hair: 'curls', chest: ['chain'], clothed: true, sx: 0.9, ped: 'block' },
  22: { k: 's', f: 1, h: 2.1, pl: 'sq', robe: 'none', mantle: sash('L', { top: 0.51, slant: -0.03, lo: 0.26, hi: 0.45, at: 1.5 }), fall: { side: 'L', x: -0.01, w: 0.19 }, strap: 'R', hair: 'long', head: ['fan'],
    pose: { ...W('R'), armR: breast('R'), armL: A(20, 30, 60), ...head(25, 0) }, ped: ['granite', 1.1] },
  23: { k: 's', f: 1, h: 1.99, pl: 'sq', robe: 'none', mantle: sash('L', { top: 0.5, slant: 0.03, lo: 0.3, hi: 0.45, at: 1.6, vol: 0.85 }), fall: { side: 'L', x: 0.1, w: 0.13 }, hair: 'bun', hd: 'wreath',
    pose: { ...W('L'), armR: A(10, 10, 15), armL: akimbo('L'), ...head(45, 5) }, itemR: ['flute', { dir: [0, -1, 0.2] }],
    place: [['trunk', 1, { at: [0.17, -0.06], h: 0.34 }]], ped: ['granite', 1.1] },
  24: { k: 's', h: 1.98, pl: 'sq', robe: 'none', leaves: { y: 0.505, l: 0.1 }, strap: 'L', cloak: { to: 0.3 }, hair: 'short', head: ['sunDisk'],
    pose: { ...W('L'), armR: { to: [-0.045, 0.635, 0.125], pole: [-0.8, -0.6, -0.2], hand: 'hold' }, armL: A(15, 10, 20), ...head(45, 5) }, itemR: ['arrows'], itemL: ['lotus'], place: [['crag', 1, { h: 0.37, w: 0.07, at: [0.03, -0.06], blooms: 3, br: 0.036 }]], ped: ['carved', 0.9], carve: 'shell' },
  25: { k: 's', f: 1, h: 2.02, pl: 'sq', robe: 'none', mantle: sash('R', { top: 0.54, lo: 0.25, hi: 0.43, at: 1.3 }), hair: 'curls', hd: 'wreath',
    pose: { ...W('R'), armR: { to: [-0.145, 0.5, 0.06], pole: [-0.9, 0.1, -0.6], hand: 'hold' }, armL: { to: [0.15, 0.525, 0.07], pole: [0.9, 0, -0.6], hand: 'hold' }, ...head(-30, 20) }, itemR: ['drape', { at: 0.35, drop: 0.3 }], holdL: 'flowers', place: [['cloud', 1, { h: 0.36, w: 0.07, at: [0.02, -0.075] }]], ped: ['carved', 0.9], carve: 'shell' },
  26: { k: 'b', h: 0.75, hair: 'short', hd: 'wreath', drape: 'L', clothed: true, sx: 1.08, ped: 'block' },
  27: { k: 'b', f: 1, h: 0.735, hair: 'curls', hd: 'cap', drape: 'L', clothed: true, look: -45, ped: 'block' },
  28: { k: 'b', f: 1, h: 0.6, hair: 'bun', drape: 'L', look: -60, ped: 'block' },
  29: { k: 'b', f: 1, h: 0.77, hd: 'cap', head: ['turban'], drape: 'R', clothed: true, look: -50, ped: 'block' },
  30: { k: 'g', ped: ['low', 0.6] },
  // --------------------------------------------------------------------------------------- the main alley, middle
  31: { k: 's', f: 1, h: 1.91, sculpt: 'justice', pl: 'sq', robe: 'none', mantle: sash('L', { top: 0.56, slant: -0.05, lo: 0.04, hi: 0.36, at: 1.3, vol: 1.2 }), fall: { side: 'L', x: 0.05, w: 0.16, from: 0.3 }, hair: 'curls', head: ['topknot'],
    pose: { ...W('R'), armR: { to: [-0.125, 0.43, 0.09], pole: [-0.9, -0.2, -0.5], hand: 'hold' }, armL: waist('L'), ...head(15, 5) }, holdR: { type: 'sword', down: true, h: 0.42 }, ped: ['carved', 0.9], carve: 'spray' },
  32: { k: 's', f: 1, h: 1.97, pl: 'sq', robe: 'none', mantle: sash('R', { top: 0.56, slant: -0.02, lo: 0.05, hi: 0.38, at: 1.4, vol: 1.2 }), fall: { side: 'R', x: -0.04, w: 0.17, from: 0.3 }, hair: 'bun',
    pose: { ...W('L'), armR: { to: [0.035, 0.625, 0.15], pole: [-0.8, -0.6, -0.1], hand: 'hold' }, armL: A(20, 40, 100), ...head(40, 20) }, holdL: { type: 'book', open: true }, itemR: ['stylus'], ped: ['carved', 0.9], carve: 'spray-left' },
  33: { k: 's', f: 1, h: 1.85, pl: 'sq', robe: 'none', mantle: sash('L', { top: 0.51, slant: 0.02, lo: 0.32, hi: 0.45, at: 1.5, vol: 0.9 }), fall: { side: 'L', x: 0.02, w: 0.15 }, belt: { y: 0.5, leafy: true, r: 0.011 }, hair: 'bun', hd: 'wreath',
    pose: { ...W('L'), armR: { to: [-0.13, 0.64, 0.13], pole: [-0.9, -0.5, -0.2], hand: 'hold' }, armL: { to: [-0.02, 0.7, 0.15], pole: [0.8, -0.5, 0], hand: 'hold' }, ...head(20, -15) }, itemL: ['tambourine'], place: [['monkey', -1]], ped: ['die', 1.2] },
  34: { k: 's', f: 1, h: 1.75, pl: 'sq', robe: 'long', mantle: { over: 'R', hem: 0.32 }, hair: 'bun', hd: 'cap',
    pose: { legR: [0, 0, 3], legL: [8, 16, -10], weight: 'R', armR: A(60, 10, 100), armL: A(20, 30, 70), ...head(-15, 20) },
    support: { type: 'stump', at: [-0.2, -0.04], h: 0.5 }, place: [['flower', -1, { h: 0.18, at: [-0.2, 0.06] }]], ped: ['die', 1.2] },
  // these two sculpted in code as well (scripts/garden-statues); the kit figures stand in while the files are on their way
  35: { k: 's', f: 1, h: 2.0, sculpt: 'truth', pl: 'sq', robe: 'none', wrap: { knot: 'L', long: 'L', lo: 0.43, hi: 0.47, slant: 0.02 }, hair: 'bun',
    pose: { legL: [0, 0, 3], legR: [28, 45, 8], weight: 'L', armR: A(120, 40, 110), armL: A(15, 15, 40), ...head(25, -25) }, itemR: ['sunface'], holdL: { type: 'book', open: true },
    place: [['globe', -1]], support: { type: 'stump', at: [-0.1, -0.09], h: 0.34 }, ped: ['carved', 0.9], carve: 'rosette' },
  36: { k: 's', f: 1, h: 1.98, sculpt: 'sincerity', pl: 'sq', robe: 'none', mantle: { over: 'L', hem: 0.08 }, hair: 'curls',
    pose: { ...W('R'), armR: A(20, 60, 120), armL: A(10, 10, 5), ...head(20, 10) }, holdR: 'sceptre', place: [['lion', 1, { at: [0.115, -0.05], h: 0.36 }]], ped: ['carved', 0.9], carve: 'rosette' },
  37: { k: 'b', sculpt: 'camilla', socle: { h: 0.21, w: 0.224, plinth: 0.25, cap: 0.74, waist: 0.48, text: 'CAMILLA' }, cap: 'step', f: 1, h: 0.74, hair: 'bun', head: ['topknot'], drape: 'L', look: -25, ped: 'block' },
  38: { k: 'b', f: 1, h: 0.76, hair: 'curls', head: ['topknot'], chest: ['sun'], drape: 'R', look: 20, bow: 10, ped: 'block' },
  39: { k: 'g', ped: ['drum', 0.5] },
  40: { k: 'b', f: 1, h: 0.7, hair: 'bun', head: ['flower'], drape: 'R', clothed: true, look: 25, ped: 'block' },
  // sculpted in code (scripts/garden-statues), like Pomona and Flora; the kit figure stands in while the file is on its way
  41: { k: 's', h: 1.97, sculpt: 'vertumnus', pl: 'sq', robe: 'none', wrap: { knot: 'R', long: 'L', lo: 0.26, hi: 0.38, fall: true }, hair: 'curls', hd: 'wreath',
    pose: { ...W('R'), armR: A(25, 130, 90), armL: A(10, 10, 20), ...head(-25, 15) }, itemR: ['fruit'], support: { type: 'stump', at: [-0.115, -0.06], h: 0.38 },
    place: [['fruitHeap', 1, { at: [0.1, 0.1] }]], ped: ['carved', 0.9], carve: 'fruit' },
  42: { k: 's', f: 1, h: 1.94, sculpt: 'pomona', pl: 'sq', robe: 'none', wrap: { knot: 'L', long: 'R', lo: 0.24, hi: 0.38, fall: true }, hair: 'locks',
    pose: { ...W('R'), armR: A(15, 10, 30), armL: { to: [0.1, 0.8, 0.045], pole: [1, -0.6, -0.2], hand: 'open' }, ...head(-25, 5) }, place: [['fruitHeap', -1, { at: [-0.1, 0.09] }], ['trunkVine', 1, { h: 0.74, at: [0.125, -0.07] }]], ped: ['carved', 0.9], carve: 'fruit' },
  // sculpted (`sculpts/ceres.*`); the kit figure is for when a file of hers cannot be had
  43: { k: 's', f: 1, h: 1.91, sculpt: 'ceres', pl: 'sq', robe: 'long', mantle: { over: 'L', hem: 0.3 }, hair: 'bun', head: ['wheat'],
    // the right hand at the waist, the bunch rising to the breast (the photographs; the dossier's elbow 100 put
    // the bunch beside the face, where it read as a second head)
    pose: { ...W('L'), armR: { to: [-0.075, 0.55, 0.1], pole: [-0.45, -0.8, -0.3], hand: 'hold' }, armL: breast('L'), ...head(-25, 12) }, holdR: 'sickle', itemR: ['flowersUp'], ped: ['carved', 0.9], carve: 'garland', seed: 3 },
  44: { k: 'b', sculpt: 'elder', socle: { h: 0.222, w: 0.224, plinth: 0.25, cap: 0.77, waist: 0.46 }, cap: 'roll', h: 0.72, hair: 'short', beard: 'long', head: ['beret'], clothed: 'coat', drape: 'L', ped: 'block' },
  45: { k: 'b', sculpt: 'plenty', socle: { h: 0.197, w: 0.218, plinth: 0.245, cap: 0.72, waist: 0.485, text: 'COPIA' }, cap: 'step', f: 1, h: 0.75, hair: 'bun', head: ['topknot'], drape: 'R', look: 20, ped: 'block' },
  46: { k: 'b', h: 0.745, hair: 'curls', beard: 'short', head: ['beret'], drape: 'L', clothed: true, bow: 5, ped: 'pillar', sculpt: 'irony', socle: false, flutes: true },
  47: { k: 'b', sculpt: 'suffering', socle: false, h: 0.715, hair: 'bald', drape: 'R', look: 15, bow: -20, sx: 0.94, ped: 'pillar', flutes: true },
  48: { k: 's', f: 1, h: 2.05, pl: 'sq', robe: 'none', mantle: sash('R', { top: 0.54, slant: -0.04, lo: 0.15, hi: 0.44, at: 1.4 }), fall: { side: 'R', x: 0.0, w: 0.16, from: 0.34 }, cloak: { style: 'shoulder', side: 'R', to: 0.45 }, hair: 'bun', sandals: true,
    pose: { ...W('L'), armR: A(20, 10, 20), armL: { to: [0.2, 0.8, 0.06], pole: [0.8, -0.8, -0.1], hand: 'hold' }, ...head(-30, 8) }, holdL: { type: 'garland', to: [0.13, 0.5, 0.08] }, place: [['post', -1]], ped: ['die', 1.2] },
  // Flora: the right hand lifts the skirt at the hip with the flowers heaped in its fold, the left holds a small
  // bunch at the shoulder (the photographs)
  49: { k: 's', f: 1, h: 2.0, sculpt: 'flora', pl: 'sq', robe: 'long', hair: 'curls', hd: 'wreath',
    pose: { ...W('L'), armR: { to: [-0.07, 0.53, 0.085], pole: [-0.55, -0.7, -0.3], hand: 'hold' }, armL: A(30, 60, 112), ...head(-25, 5) }, itemR: ['apron'], holdL: 'flowers', ped: ['carved', 0.9], carve: 'garland' },
  50: { k: 'b', f: 1, h: 0.74, hair: 'locks', hd: 'wreath', drape: 'L', look: 20, bow: 10, ped: 'block' },
  51: { k: 's', h: 2.0, pl: 'oct', robe: 'none', mantle: { ...sash('R', { top: 0.53, lo: 0.24, hi: 0.45, at: 1.4 }), fly: 0.8 }, cloak: { to: 0.3 }, hair: 'short',
    pose: { ...W('R'), armR: A(80, 10, 20), armL: A(30, 10, 30), ...head(-30, 0) }, holdR: { type: 'scroll', open: false }, place: [['trunk', 1, { at: [0.205, 0.035], h: 0.5, w: 0.062 }]], ped: ['die', 1.2] },
  52: { k: 'b', h: 0.8, hair: 'short', beard: 'short', head: ['beret'], clothed: 'coat', drape: 'R', look: -10, sx: 1.1, ped: 'pillar', beretTilt: 0.45 },
  53: { k: 'b', h: 0.74, hair: 'short', beard: 'long', head: ['turban'], drape: 'L', clothed: true, look: -10, ped: 'pillar' },
  // sculpted in code (scripts/garden-statues) as well, both; the kit figures stand in while the files are on their way
  54: { k: 's', f: 1, h: 2.0, sculpt: 'architecture', pl: 'sq', robe: 'none', wrap: { knot: 'R', long: 'L', lo: 0.33, hi: 0.42 }, hair: 'locks',
    pose: { ...W('R'), armR: A(70, 120, 130), armL: A(25, 80, 80), ...head(60, 5) }, itemR: ['dividers'], holdL: { type: 'scroll', open: true }, place: [['pier', 1, { h: 0.7, at: [0.1, -0.085] }]], ped: ['carved', 0.9], carve: 'swag' },
  55: { k: 's', f: 1, h: 2.0, sculpt: 'navigation', pl: 'sq', robe: 'none', wrap: { knot: 'L', long: 'R', lo: 0.34, hi: 0.43 }, hair: 'bun',
    pose: { ...W('R'), armR: A(30, 40, 100), armL: A(20, 30, 60), ...head(-25, 5) }, itemR: ['compass'], holdL: { type: 'scroll', open: true }, place: [['rudder', -1, { h: 0.72, at: [-0.12, -0.12] }]], ped: ['carved', 0.9], carve: 'rosette' },
  56: { k: 'b', h: 0.575, hair: 'short', beard: 'long', hd: 'veil', drape: 'L', clothed: true, bow: 20, ped: 'pillar' },
  57: { k: 'b', sculpt: 'roman', socle: { h: 0.21, w: 0.236, plinth: 0.28, cap: 0.77, waist: 0.52 }, h: 0.74, hair: 'short', drape: 'L', clothed: true, ped: 'block' },
  58: { k: 'b', f: 1, h: 0.67, hair: 'bun', hd: 'diadem', drape: 'L', clothed: true, look: 25, bow: -15, ped: 'block' },
  59: { k: 'b', h: 0.65, hair: 'short', head: ['sideRolls'], drape: 'L', clothed: true, ped: 'block' },
  60: { k: 'g', ped: ['drum', 0.5] },
  61: { k: 's', f: 1, h: 1.95, pl: 'sq', robe: 'none', mantle: sash('R', { top: 0.56, slant: 0.01, lo: 0.08, hi: 0.4, at: 1.4, vol: 1.1 }), strap: 'L', fall: { side: 'R', x: -0.02, w: 0.2 }, hair: 'bun',
    pose: { legR: [0, 0, 3], legL: [26, 44, 8], weight: 'R', armR: A(15, 10, 20), armL: breast('L'), ...head(-60, 5) }, holdL: { type: 'wreath', r: 0.05 }, place: [['fasces', -1], ['moneybag', 1]], ped: ['die', 1.2] },
  62: { k: 's', h: 1.99, pl: 'sq', robe: 'none', mantle: sash('L', { top: 0.53, lo: 0.2, hi: 0.46, at: 1.5 }), fall: { side: 'L', x: 0.05, w: 0.16 }, cloak: { style: 'shoulder', side: 'L', to: 0.5 }, hair: 'curls', beard: 'long', build: 'heroic',
    pose: { ...W('R'), armR: waist('R'), armL: A(15, 30, 60), ...head(25, -20) }, holdL: 'book', place: [['altar', -1, { h: 0.66, at: [-0.17, -0.12] }]], ped: ['granite', 1.1] },
  63: { k: 's', f: 1, h: 2.02, pl: 'sq', robe: 'none', hair: 'curls', head: ['topknot', 'lilies'],
    pose: { ...W('L'), armR: { to: [-0.12, 0.585, 0.12], pole: [-0.9, 0, -0.5], hand: 'hold' }, armL: A(10, 10, 10), ...head(15, 5) }, itemR: ['drape', { at: 0.6, drop: 0.16 }], itemL: ['drape', { at: 0.5, drop: 0.2 }], place: [['crag', 1, { h: 0.33, w: 0.07, at: [0.03, -0.07] }], ['dragon', -1]], ped: ['die', 1.2] },
  64: { k: 'b', sculpt: 'caesonia', socle: { h: 0.197, w: 0.218, plinth: 0.25, cap: 0.72, waist: 0.47, text: 'CAESONIA' }, cap: 'step', f: 1, h: 0.72, hair: 'curls', chest: ['chain'], drape: 'L', look: -20, bow: 10, ped: 'block' },
  65: { k: 'b', sculpt: 'domna', socle: { h: 0.176, w: 0.236, plinth: 0.256, cap: 0.776, waist: 0.54 }, cap: 'roll', f: 1, h: 0.75, hair: 'parted', hd: 'diadem', head: ['crescent'], drape: 'L', clothed: true, look: 20, bow: 10, ped: 'block' },
  66: { k: 'b', f: 1, h: 0.72, hair: 'locks', head: ['rays'], chest: ['sun'], drape: 'R', bow: -5, ped: 'block' },
  67: { k: 'b', f: 1, h: 0.69, hair: 'long', drape: 'L', clothed: true, look: 25, bow: -20, sx: 1.12, ped: 'block' },
  68: { k: 'b', h: 0.66, hair: 'short', hd: 'wreath', drape: 'L', clothed: true, look: 25, sx: 0.95, ped: 'block' },
  69: { k: 'b', f: 1, h: 0.86, hair: 'curls', chest: ['collar'], drape: 'L', clothed: true, sx: 1.25, ped: 'block' },
  70: { k: 's', f: 1, h: 2.0, pl: 'sq', robe: 'none', hair: 'curls', hd: 'wreath',
    pose: { ...W('R'), armR: { to: [-0.03, 0.765, 0.115], pole: [-0.8, -0.6, -0.1], hand: 'hold' }, armL: A(15, 60, 40), ...head(-10, 10) }, itemR: ['bird'], itemL: ['drape', { at: 0.75, drop: 0.2 }], 
    place: [['trunk', -1, { at: [-0.15, -0.07], h: 0.3 }], ['crocodile', 1]], ped: ['die', 1.2] },
  71: { k: 'b', h: 0.775, hd: 'helmet', drape: 'L', clothed: true, look: 25, ped: 'block' },
  72: { k: 'b', sculpt: 'general', socle: { h: 0.232, w: 0.254, plinth: 0.215, cap: 0.76, waist: 0.5, text: 'JULIO CESARE' }, cap: 'slope', h: 0.81, hair: 'short', hd: 'wreath', drape: 'R', clothed: true, look: 20, sx: 0.95, ped: 'block' },
  73: { k: 'b', h: 0.7, hair: 'curls', head: ['topknot'], drape: 'L', look: -25, ped: 'block' },
  74: { k: 'b', h: 0.65, hair: 'short', hd: 'wreath', drape: 'L', clothed: true, look: 25, ped: 'pillar' },
  75: { k: 'b', h: 0.8, hair: 'short', head: ['moustache'], chest: ['collar'], drape: 'L', clothed: true, look: -10, sx: 1.2, ped: 'block' },
  76: { k: 'b', h: 0.69, hair: 'short', hd: 'wreath', drape: 'L', clothed: true, look: -15, bow: 15, sx: 1.2, ped: 'block' },
  77: { k: 's', f: 1, h: 1.88, pl: 'sq', robe: 'none', mantle: { ...sash('R', { top: 0.54, slant: 0.03, lo: 0.24, hi: 0.44, at: 1.4 }), fly: 0.3 }, cloak: { to: 0.1 }, hd: 'helmet', head: ['plumes'], hair: 'locks',
    pose: { ...W('L'), armR: A(35, 110, 80), armL: A(15, 60, 40), ...head(15, 20) }, holdL: { type: 'torch', down: true, h: 0.36 }, place: [['medusa', -1]], ped: ['granite', 1.2] },
  78: { k: 's', h: 1.98, pl: 'sq', robe: 'none', mantle: { ...sash('L', { top: 0.54, lo: 0.22, hi: 0.4, at: 1.4 }), fly: 0.4 }, fall: { side: 'R', x: -0.08, w: 0.15 }, cloak: { style: 'shoulder', side: 'L', to: 0.45 }, hair: 'curls', beard: 'long', head: ['turban'], build: 'heroic',
    pose: { ...W('R'), armR: A(30, 100, 115), armL: A(38, 120, 125), ...head(0, 22), lean: 6 }, itemR: ['baby'], ped: ['die', 1.2] },
  79: { k: 'b', h: 0.56, hair: 'short', janus: true, sx: 0.88, ped: 'block' },
  80: { k: 's', h: 1.74, pl: 'sq', robe: 'none', mantle: { ...sash('L', { top: 0.53, lo: 0.24, hi: 0.42, at: 1.4 }), fly: 0.5 }, fall: { side: 'L', x: 0.0, w: 0.2 }, strap: 'L', hair: 'curls', hd: 'wreath',
    pose: { ...W('L'), armR: { to: [-0.215, 0.955, 0.035], pole: [-1, -0.35, 0], hand: 'hold' }, armL: { to: [0.175, 0.555, 0.1], pole: [0.8, 0.1, -0.6], hand: 'hold' }, ...head(-40, -4) }, itemR: ['grapes'], itemL: ['patera'], ped: ['low', 0.6] },
  81: { k: 's', f: 1, h: 2.0, pl: 'sq', robe: 'none', mantle: sash('L', { top: 0.49, slant: 0.02, lo: 0.3, hi: 0.44, at: 1.5, vol: 0.8 }), fall: { side: 'L', x: 0.07, w: 0.15 }, strap: 'R', hair: 'bun', hd: 'diadem',
    pose: { ...W('R'), armR: A(10, 10, 15), armL: { to: [0.165, 0.775, 0.105], pole: [0.8, -0.8, -0.2], hand: 'hold' }, ...head(-25, 5) }, holdR: 'palm', itemL: ['flame'], ped: ['die', 1.2] },
  82: { k: 's', f: 1, h: 2.0, pl: 'sq', robe: 'none', mantle: sash('L', { top: 0.51, slant: -0.02, lo: 0.27, hi: 0.44, at: 1.5, vol: 0.9 }), fall: { side: 'L', x: -0.03, w: 0.18 }, strap: 'L', hair: 'bun', hd: 'diadem',
    pose: { ...W('L'), armR: A(20, 80, 100), armL: A(20, 80, 100), ...head(15, 10) }, itemR: ['beads'], ped: ['die', 1.2] },
  83: { k: 's', f: 1, h: 1.96, pl: 'oct', robe: 'long', mantle: sash('R', { top: 0.56, slant: 0.02, lo: 0.2, hi: 0.4, at: 1.4, vol: 1.1 }), strap: 'L', hair: 'bun', head: ['jewel'],
    pose: { ...W('L'), armR: A(15, 20, 30), armL: breast('L'), ...head(-25, -25) }, holdR: { type: 'scroll', open: true }, place: [['crag', 1, { h: 0.24, at: [0.12, -0.06] }]], ped: ['die', 1.2] },
  84: { k: 'b', f: 1, h: 0.63, hair: 'locks', head: ['tallTurban'], drape: 'R', look: 25, bow: 10, ped: 'block' },
  85: { k: 'b', sculpt: 'august', socle: { h: 0.176, w: 0.21, plinth: 0.29, cap: 0.69, waist: 0.52, text: 'AVGVSTO' }, cap: 'roll', h: 0.67, hair: 'short', drape: 'R', clothed: true, look: 10, ped: 'block' },
  86: { k: 's', h: 1.97, pl: 'sq', robe: 'none', belt: { y: 0.5, leafy: true, r: 0.009 }, chlamys: true, hair: 'short',
    pose: { legR: [0, 0, 3], legL: [8, 22, 13], weight: 'R', armR: akimbo('R'), armL: A(10, 10, 20), ...head(20, 20) }, itemL: ['drape', { at: 0.35, drop: 0.3 }],
    place: [['trunk', -1, { at: [-0.15, -0.06], h: 0.36 }]], ped: ['low', 0.6] },
  87: { k: 'b', sculpt: 'trajan', socle: { h: 0.25, w: 0.262, plinth: 0.22, cap: 0.72, waist: 0.53, text: 'TRAIANO' }, cap: 'slope', h: 0.765, hair: 'short', drape: 'L', clothed: true, ped: 'block' },
  88: { k: 's', f: 1, h: 1.93, pl: 'sq', robe: 'none', mantle: sash('R', { top: 0.53, slant: 0.03, lo: 0.24, hi: 0.45, at: 1.4 }), fall: { side: 'R', x: 0.0 }, hair: 'bun',
    pose: { legL: [0, 0, 3], legR: [10, 22, -6], weight: 'L', armR: { to: [0.03, 0.675, 0.135], pole: [-0.8, -0.6, -0.1], hand: 'hold' }, armL: { to: [0.075, 0.742, 0.115], pole: [1, -0.2, -0.3], hand: 'open' }, ...head(35, 20) }, holdR: { type: 'wreath', r: 0.05 },
    place: [['obelisk', 1, { h: 0.53, at: [0.165, 0.02] }]], ped: ['die', 1.2] },
  89: { k: 's', f: 1, h: 1.81, pl: 'sq', robe: 'long', cloak: { to: 0.1 }, hd: 'helmet', head: ['plumes'], chest: ['boss'],
    pose: { ...W('R'), armR: A(10, 10, 30), armL: A(100, 30, 90), ...head(15, 20) }, holdL: { type: 'spear', h: 1.25 }, place: [['owl', 1]], ped: ['die', 1.2] },
  90: { k: 'g', ped: ['high', 1.8] },
};
