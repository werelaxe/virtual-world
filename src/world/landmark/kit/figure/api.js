/**
 * The human figure of the sculpture kit: `figure`, `bust` and `wings` (kit/sculpture.js delegates here, so every
 * model keeps calling `g.figure(...)`, `g.bust(...)`, `g.wings(...)`). The carving itself is in the modules next
 * to this file: `body.js` (skeleton, torso, limbs, hands, feet), `head.js` (the face), `hair.js` (hair, beards,
 * wigs, headdresses), `drapery.js` and `garments.js` (clothes), `attributes.js` (what the hands hold), `index.js`
 * (the figure put together), `mesh.js` (lofting helpers and the statue finish).
 *
 * Every figure stands on the origin of the current frame and faces +z. Sizes are metres. The current material is
 * used (`M.statueMarble`, `M.statueBronze`, ...).
 */
import { box, lathe, capsule, extrude } from '../solids.js';
import { drawFigure, drawBust } from './index.js';

/** Named poses of `figure`. Arms: `[raise, out, elbow]`, legs: `[forward, knee, out]`, degrees. */
export const POSES = Object.freeze({
  stand: { armR: [8, 80, 12], armL: [8, 80, 12], legR: [0, 0, 3], legL: [0, 0, 3] },
  contrapposto: { armR: [20, 40, 35], armL: [10, 80, 15], legR: [0, 0, 3], legL: [14, 22, 6], twist: 8 },
  /** Right arm raised to the sky, left holding a staff: the angel of the Alexander Column. */
  pointUp: { armR: [165, 30, 12], armL: [55, 25, 50], legR: [0, 0, 3], legL: [8, 12, 5], bow: 22 },
  blessing: { armR: [100, 20, 55], armL: [30, 50, 60], legR: [0, 0, 3], legL: [8, 12, 4] },
  orant: { armR: [120, 70, 40], armL: [120, 70, 40], legR: [0, 0, 3], legL: [0, 0, 3] },
  /** Both arms up carrying a load: atlantes. */
  atlas: { armR: [150, 60, 95], armL: [150, 60, 95], legR: [6, 10, 4], legL: [-4, 4, 4], bow: 25, lean: 8 },
  stride: { armR: [40, 10, 25], armL: [-25, 10, 15], legR: [-18, 8, 3], legL: [28, 25, 3], lean: 6 },
  /** Arm stretched forward with a wreath: Victory, Glory. */
  victory: { armR: [100, 15, 8], armL: [25, 60, 30], legR: [-8, 4, 3], legL: [16, 18, 3], lean: 5 },
  trumpet: { armR: [95, 10, 120], armL: [20, 70, 20], legR: [0, 0, 3], legL: [10, 14, 4], bow: -12 },
  /** Astride a horse. */
  ride: { armR: [35, 20, 60], armL: [35, 20, 60], legR: [55, 70, 24], legL: [55, 70, 24] },
  /** Rider with the right arm stretched out: the Bronze Horseman. */
  command: { armR: [80, 70, 5], armL: [35, 20, 60], legR: [55, 70, 24], legL: [55, 70, 24], look: -15 },
  sit: { armR: [20, 30, 70], armL: [20, 30, 70], legR: [85, 85, 6], legL: [85, 85, 6] },
  /** Charioteer holding reins. */
  drive: { armR: [60, 15, 30], armL: [60, 15, 30], legR: [0, 0, 5], legL: [10, 10, 5], lean: 4 },
  /**
   * An allegory of the Summer Garden: the left arm lowered, its hand at the hip holding an attribute that rises
   * along the arm (a horn of plenty opens beside the shoulder), the right hand at the breast.
   */
  allegory: { armR: { to: [-0.005, 0.735, 0.1], pole: [-0.7, -0.6, -0.2], hand: 'breast' }, armL: [14, 45, 50], legR: [0, 0, 3], legL: [10, 20, 7], look: 14, bow: 10, twist: -4 },
  /**
   * Abundance, as the owner's marble in the Summer Garden stands: the left hand at the breast, the right arm
   * lowered with the horn of plenty at the hip, the weight on the left leg, the head turned to her left.
   */
  abundance: { armL: { to: [0.012, 0.745, 0.1], pole: [0.7, -0.6, -0.2], hand: 'breast' }, armR: [16, 40, 48], legL: [0, 0, 3], legR: [12, 24, 6], look: 22, bow: 7, tilt: 9, twist: 5 },
  /** The right hand laid on the breast, the left arm hanging. */
  handOnBreast: { armR: { to: [-0.005, 0.74, 0.1], pole: [-0.7, -0.6, -0.2], hand: 'breast' }, armL: [8, 70, 18], legR: [0, 0, 3], legL: [10, 18, 6], look: 10, bow: 8 },
  /** An attribute held low by the hip in the left hand (a vessel, a mask, a wreath). */
  holdHip: { armR: [10, 70, 20], armL: [16, 40, 60], legR: [0, 0, 3], legL: [10, 18, 6], look: -8, bow: 5 },
  /** An attribute held up at the chest in the crook of the left arm (a horn of plenty, a sheaf, a book). */
  holdChest: { armR: [10, 70, 20], armL: [22, 35, 118], legR: [0, 0, 3], legL: [10, 18, 6], look: 10, bow: 6 },
  /** The right arm raised high (a torch, a wreath), the left hanging. */
  raiseArm: { armR: [150, 35, 20], armL: [10, 75, 20], legR: [0, 0, 3], legL: [10, 18, 6], look: -10, bow: -10 },
  /** Leaning with the left hand on a column (`support: { type: 'column', under: 'L' }`). */
  leanColumn: { armR: [12, 60, 30], armL: { to: [0.19, 0.47, -0.02], pole: [0.5, -0.2, -0.8], hand: 'flat' }, legR: [0, 0, 3], legL: [6, 14, 2], hips: -5, shoulders: 7, look: 15, bow: 8 },
  /** Seated (on `seat`, or on the caller's block), the hands on the knees. */
  seated: { armR: [25, 35, 80], armL: [20, 40, 70], legR: [82, 80, 8], legL: [75, 68, 10], bow: 8, look: 10, lean: 4 },
  /** Walking forward, the arms swinging. */
  striding: { armR: [30, 20, 20], armL: [-20, 10, 15], legR: [-16, 8, 3], legL: [26, 24, 3], lean: 4, look: 5 },
});

/**
 * A human figure, `h` metres tall, standing on the origin and facing +z: a carved body (an eight-head canon,
 * muscles, collar bones, knees and ankles, weight on one leg), a carved face and hair, hands with fingers that
 * hold attributes, feet with toes or sandals, and drapery with real folds. Statues people walk up to take
 * `detail: 'high'` (11 to 20 thousand triangles); attic and roof statues keep the default `'low'` (under 1200);
 * the mid level is about 300 to 600 and far is a silhouette of 36.
 *
 * Body and pose:
 * - `pose`: a name from `POSES` or an object: `lean` (torso forward), `twist` (shoulders against hips), `bow`
 *   (head down), `look` (head turned), `tilt` (head inclined to the figure's left shoulder; degrees), `armR` /
 *   `armL`: `[raise, out, elbow]` (raise 0 = hanging, 90 = level, 180 = straight up; out 0 = forwards, 90 =
 *   sideways) or a hand target `{ to: [x, y, z], pole, hand }` (figure heights in the upright frame, `pole` =
 *   where the elbow points, `hand` = its shape), `legR` / `legL`: `[forward, knee, out]`. A partial object
 *   overrides the named `base` pose: `{ base: 'stand', armR: [120, 20, 10] }`. Right and left are the figure's
 *   own (its right arm is on the viewer's left). Contrapposto is automatic when one knee is bent more than the
 *   other (the straight leg carries the weight, its hip rises and swings out, the shoulders answer); override
 *   with `contra` (0..1), `hips`, `shoulders` (roll, degrees), `weight` ('R' | 'L');
 * - `female: true`; `child: true` (a putto: big head, short limbs);
 * - `build`: a name from `BUILDS` (body.js) or `{ type, brawn, limb, waist, belly, sh, soft }`: `'normal'`,
 *   `'heroic'` (a Hercules: broad shoulders, heavy limbs, cut muscles), `'slender'`, `'youth'` (nearly grown:
 *   narrow shoulders, thin limbs), `'full'` (soft and fleshy: a matron, Bacchus), `'stout'` (a heavy man with a
 *   paunch), `'old'` (thin limbs, a slack belly, the ribs showing);
 * - `detail`: `'low'` (default; attic, roof, chariot, relief) | `'medium'` (4 to 8 thousand: the carved head
 *   and folds, simpler hands and feet) | `'high'` (or `'full'`); the mid level of `'high'` is the low figure;
 * - `handR` / `handL`: hand shape `'open' | 'hold' | 'fist' | 'point' | 'breast' | 'flat' | 'up'` (default from
 *   what it holds: fingers close round a staff, a hilt, a horn);
 *
 * Clothes: `dress` names a whole garment from `GARMENTS` (garments.js); every option below overrides it.
 * - `dress`: `'nude' | 'chiton' | 'tunic' | 'peplos' | 'wet' | 'himation' | 'philosopher' | 'hipMantle' | 'toga'
 *   | 'chlamys' | 'cuirass' | 'frock' | 'uniform' | 'justaucorps' | 'greatcoat' | 'ermine' | 'cassock' | 'exomis'
 *   | 'slipped'`;
 * - `robe`: `'long'` (a chiton to the feet, girdled under the breasts; the default), `'short'` (a tunic to the
 *   knees, belted), `'none'` (nude), `'coat'`, `'cassock'`, or `{ kind, bare, cling, deep, folds, lean, blow, hem,
 *   flare, open, seed }`: `bare: 'R' | 'L'` slips the gown off that shoulder (the shoulder, the arm and the
 *   breast bare, the turned edge slanting across the chest from a clasp on the other shoulder: an exomis, a
 *   baroque Flora), `cling` 0..1 draws the gown round the legs (the knees and thighs show through, the
 *   folds gather between them: baroque wet drapery), `deep` scales the depth of the folds (1), `folds` their
 *   number (14 at the high level), `lean` 0..1 how far the crests hang over the valleys (undercut; 0.75),
 *   `blow: { a, w, amount, from }` blows the hem out round angle `a` (radians from the front towards the
 *   figure's left), `hem` the hem of a short tunic (0.27), `open` the front gap of a coat (radians);
 * - `overfold: true | { from, to, deep, folds }`: the overfold of a peplos hanging over the girdle; `sleeves: false` bares
 *   the arms of a gown;
 * - `mantle`: `true` | `'L'` | `'R'` | `{ over, wrap, vol, hem, folds, deep, pull, cling, twist, fly, arm, armTo,
 *   cascade, cascadeTo, seed }`: `wrap` is a name from `WRAPS` (drapery.js): `'diagonal'` (a himation over one
 *   shoulder and across to the other hip, an apron of swags), `'toga'` (the same way round to the ankles),
 *   `'hips'` (slipped to the hips: Venus, a river god), `'swag'` (a baroque swag slung low across the hips, the
 *   hem slanting and flying on the `over` side); `vol` its bulk, `folds` / `deep` its carving, `cling` 0..1 how
 *   tightly it is wound round the legs, `twist` how the folds wind round the body (radians per figure height),
 *   `pull` 0..1.6 makes the swags of a `'diagonal'` or `'toga'` wrap run down from the shoulder to the far hip
 *   instead of sagging evenly (a heavy cloak held at the hip: `pull: 1.3`),
 *   `fly` 0..1 blows its free end out, `arm: 'L' | 'R'` lays its end over that forearm (hanging to `armTo`
 *   figure heights), `cascade: false` drops the pleated end at the hip;
 * - `cloak`: `true` | `{ style, to, fur, deep, blow, side, fly }`: `style` `'back'` (from both shoulders down the
 *   back, clasped on the right shoulder), `'chlamys'` (a short cloak pinned on the right shoulder, over the left
 *   arm), `'cape'` (a greatcoat on the shoulders, covering the arms), `'ermine'` (a robe of state to the ground
 *   with an ermine cape), `'shoulder'` (the end of a mantle thrown over shoulder `side` 'L' | 'R': it covers the
 *   shoulder and the upper arm and falls to the hip, blown out by `fly` 0..1; a forearm folded back against the
 *   body is under it; with `mantle: { wrap: 'swag' }` the baroque mantle that leaves the breast free); `to` its
 *   hem in figure heights; a mantle and a cloak are worn over a coat too (a general wound in his cloak:
 *   `dress: 'uniform', mantle: { wrap: 'diagonal', vol: 1.25, hem: 0.1 }, cloak: { style: 'back', to: 0.1 }`);
 * - `armor: 'cuirass'`: a muscle cuirass with shoulder straps and two rows of pteryges over the tunic;
 * - `coat: { cut, collar, cuffs, len, open, epaulettes }`: `cut` `'frock'` (lapels, a cravat) | `'uniform'` (a
 *   standing collar, buttoned to the neck) | `'justaucorps'` (the 18th century: full skirts to the knees, big
 *   cuffs with buttons, a jabot, breeches, buckled shoes); `fur: true` a fur collar and edges; `coatLen` its
 *   hem;
 * - `epaulettes`, `sash: 'R' | 'L'` (the ribbon of an order over that shoulder), `star: true` (its star),
 *   `boots: true` (boots with cuffs), `sandals`, `shoes`;
 * - `seed`: varies the folds;
 *
 * Head:
 * - `face`: a name from `FACE` (head.js) or `{ type, ...numbers }`: `'classical'` (the default), `'baroque'`
 *   (round, heavy lids, a small full mouth: the garden marbles), `'youth'`, `'mature'`, `'old'`, `'matron'`,
 *   `'child'`, `'portrait'` (a natural nose, drilled pupils: give it the sitter's numbers: `noseHook`,
 *   `noseProj`, `noseTip`, `brow`, `chin`, `jawSq`, `doubleChin`, `jowls`, `cheeks`, `lips`, `smile`,
 *   `forehead`, `wrinkles`, ... all listed on `FACE.classical`: 1 is the classical value, or 0 where the
 *   classical face has none);
 * - `hair`: a name from `HAIR` (hair.js) or `{ style, locks, ... }`: `'short' | 'curls' | 'balding' | 'parted'
 *   | 'bun' | 'knot' (an antique knot high on the back) | 'topknot' | 'roll' | 'locks' | 'long' | 'wig' (rows of
 *   side curls and a queue) | 'queue' | 'allonge' (a full-bottomed wig) | 'bald' | 'none'` (default: bun for a
 *   woman, curls for a man); `locks: n` lets n curls fall on the shoulders;
 * - `beard`: `true` | a name from `BEARD`: `'short' | 'long' | 'forked' | 'full' | 'goatee' | 'sideburns'`;
 *   `moustache: true`;
 * - `headdress`: `'diadem' | 'wreath' (laurel) | 'feathers' (ostrich plumes) | 'helmet' | 'crown' | 'veil' |
 *   'cap'`; `helmet: true` is the same as `headdress: 'helmet'`; `halo: true`;
 * - `wings`: `true` or `{ span, raise, sweep }`, see `wings`;
 *
 * Attributes:
 * - `holdR` / `holdL`: `'cross' | 'staff' | 'spear' | 'banner' | 'trident' | 'sword' | 'shield' | 'club' |
 *   'torch' | 'trumpet' | 'wreath' | 'flowers' | 'garland' | 'cornucopia' | 'branch' | 'palm' | 'scroll' | 'book'
 *   | 'mirror' | 'scales' | 'sceptre' | 'globe' | 'lyre' | 'mask' | 'vessel' | 'urn' | 'jug' | 'amphora' |
 *   'serpent' | 'sickle' | 'sheaf' | 'lionskin' | 'owl' | 'eagle' | 'putto'` or `{ type, h, w, r, mat, ... }`
 *   (`h`, `w`, `r` in figure heights; `up` / `down` / `dir` turn a sword or a torch; `open` a book or a scroll;
 *   `ground` puts a globe, an owl or an eagle at the feet; `on: 'staff'` coils a serpent round a staff; a
 *   cornucopia takes `rise` (how far its mouth stands above the hand: 0.3 = by the shoulder, 0.13 = cradled low,
 *   the harvest at the breast), `lean` (outwards, 0.07) and `size`; an eagle takes `wings: 'closed'`; a putto
 *   takes `h`, `at` ([x, y, z] of its feet, figure heights) and `figure` options, and is carried when `rot`
 *   ([x, y, z] degrees about its feet) lays it across the arms, with `pose` its own pose; a lowered sword stops
 *   at the ground);
 * - `support`: `'stump' | 'column'` or `{ type, at: [x, z], h, under: 'R' | 'L' }`: the tree stump of a marble
 *   copy beside the weight leg, or a column under a hand (pose `leanColumn`);
 * - `seat`: `true` | `'block'` | `'rock'` | `{ type, w, d }` under a seated figure;
 * - `plinth`: height of a square block under the feet (in the current material);
 * - `finish: false` turns off the statue finish (cavity darkening, weathering of marble, patina of bronze).
 *
 * The current material is used: `M.statueMarble` for garden marble, `M.statueBronze` for monuments.
 * Returns `{ handR, handL, head, top }` in the frame of the figure.
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function figure(g, o = {}) {
  const H = o.h || 2;
  const pIn = typeof o.pose === 'string' ? POSES[o.pose] : o.pose;
  const P = { ...POSES.stand, ...(pIn && pIn.base ? POSES[pIn.base] : null), ...pIn };
  let y0 = 0;
  g.push();
  const m0 = g.m;
  if (o.plinth) {
    box(g, { w: H * 0.36, d: H * 0.36, h: o.plinth, open: 'b' });
    y0 = o.plinth;
    g.at(0, y0, 0);
  }
  const out = { handR: [0, 0, 0], handL: [0, 0, 0], head: [0, H * 0.93, 0], top: y0 + H };
  if (g.far) {
    // silhouette: a tapering body and a head
    lathe(g, { profile: [[H * 0.1, 0], [H * 0.085, H * 0.5], [H * 0.12, H * 0.8], [H * 0.04, H * 0.86]], sides: 4 });
    box(g, { w: H * 0.1, d: H * 0.1, h: H * 0.13, y: H * 0.86 });
    if (o.wings) wings(g, { h: H, ...(o.wings === true ? {} : o.wings) });
    g.pop();
    return out;
  }
  const fig = drawFigure(g, o, P);
  const S = fig.S;
  if (o.wings) {
    // rooted at the shoulder blades: follow the torso into the pose
    const w = 0.957;
    g.push().at(S.pivot[0], S.pivot[1], S.pivot[2]).rotX(S.lean * w).rotY(S.twist * w).rotZ(S.hipRoll + (S.shRoll - S.hipRoll) * w);
    g.at(-S.pivot[0], -S.pivot[1], -S.pivot[2]);
    wings(g, { h: H, ...(o.wings === true ? {} : o.wings) });
    g.pop();
  }
  // the points are in the figure frame: give them back in the caller's
  out.handR = g.local(g.point(...fig.hands[-1]), m0);
  out.handL = g.local(g.point(...fig.hands[1]), m0);
  out.head = g.local(g.point(...S.headC), m0);
  g.pop();
  return out;
}

/**
 * A bust on a round socle, standing on the origin and facing +z: head, neck, shoulders and chest cut under the
 * breast, carved like `figure` (and with its head options: `female`, `child`, `face`, `hair`, `beard`,
 * `moustache`, `headdress`, `helmet`, `build`, `detail`, `finish`). `h`: height from the foot of the socle to
 * the crown (0.8); `socle`: its height (0.18 h, 0 = none); `drape: true` lays a mantle over the left shoulder
 * and across the chest (two rolls of twisted pleats); `clothed: true` dresses the chest in a gown, `'coat'` in a
 * coat with lapels and a cravat, `'uniform'` in a uniform with a standing collar
 * (`epaulettes`, `sash: 'R' | 'L'`, `star` as on a figure); the arms are cut off under the round of the
 * shoulders (`stumps: false` leaves the chest alone); `look`, `bow`, `tilt`: turn, bow and inclination of the
 * head (degrees). Returns `{ head, top }` in the caller's frame.
 * @param {import('./geo.js').Geo} g
 * @param {Object} o
 */
export function bust(g, o = {}) {
  const h = o.h || 0.8;
  const socle = o.socle === undefined ? 0.18 * h : o.socle;
  const H = (h - socle) / 0.36;
  g.push();
  const m0 = g.m;
  const out = { head: [0, h - 0.065 * H, 0], top: h };
  if (socle > 0) {
    const w = 0.12 * H;
    lathe(g, { profile: [[w, 0], [w, socle * 0.18], [w * 0.8, socle * 0.3], [w * 0.55, socle * 0.55], [w * 0.5, socle * 0.8], [w * 0.75, socle * 0.92], [w * 0.75, socle], [0, socle]], segments: g.seg(16, 8, 4) });
  }
  if (g.far) {
    box(g, { w: H * 0.22, d: H * 0.13, h: H * 0.16, y: socle });
    box(g, { w: H * 0.1, d: H * 0.11, h: H * 0.13, y: socle + H * 0.21 });
    g.pop();
    return out;
  }
  g.at(0, socle - 0.64 * H, 0);
  const P = { ...POSES.stand, look: o.look || 0, bow: o.bow || 0, tilt: o.tilt || 0 };
  const b = drawBust(g, { ...o, h: H }, P);
  out.head = g.local(g.point(...b.S.headC), m0);
  g.pop();
  return out;
}

const WING = [
  [0, 0.07], [0.22, 0.17], [0.55, 0.16], [0.84, 0.08], [1, -0.05], [0.9, -0.15], [0.8, -0.1], [0.71, -0.23], [0.58, -0.17], [0.48, -0.31],
  [0.35, -0.24], [0.24, -0.35], [0.12, -0.26], [0, -0.2],
];

/**
 * A pair of wings for a figure `h` tall (rooted at the shoulder blades of a figure standing on the origin).
 * `span`: length of one wing in figure heights (0.75); `raise`: angle of the wing above the horizontal (40;
 * −70 = folded down the back); `sweep`: how far the wings point backwards (35; 0 = straight out to the sides).
 * @param {import('./geo.js').Geo} g
 * @param {{h?: number, y?: number, span?: number, raise?: number, sweep?: number, root?: number[]}} o
 */
export function wings(g, o = {}) {
  const H = o.h || 2;
  const len = (o.span === undefined ? 0.75 : o.span) * H;
  const raise = o.raise === undefined ? 40 : o.raise, sw = o.sweep === undefined ? 35 : o.sweep;
  const root = o.root || [H * 0.045, (o.y || 0) + H * 0.76, -H * 0.055];
  const th = g.far ? 0.012 * H : 0.02 * H;
  const pts = (g.far ? [WING[0], WING[2], WING[4], WING[9], WING[13]] : g.mid ? WING.filter((_, i) => i % 2 === 0 || i === 13) : WING).map((p) => [p[0] * len, p[1] * len]);
  for (const side of [-1, 1]) {
    g.push().at(side * root[0], root[1], root[2]);
    if (side < 0) g.mirrorX();
    g.rotY(sw).rotZ(raise);
    extrude(g, { pts, z0: -th / 2, z1: th / 2 });
    if (g.near) {
      // a raised arm of the wing and a second row of feathers give it relief
      capsule(g, [0, len * 0.06, 0], [len * 0.8, len * 0.08, 0], th * 1.4, th * 0.6, { segments: 5, rings: 1 });
      extrude(g, { pts: pts.map((p) => [p[0] * 0.72, p[1] * 0.62 + len * 0.02]), z0: -th * 0.9, z1: th * 0.9 });
    }
    g.pop();
  }
  return g;
}
