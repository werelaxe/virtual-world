/**
 * Carved beasts of the landmark kit: the big cat (lion, lioness), the sphinx, the winged lion, the eagle. The
 * functions of kit/sculpture.js (`lion`, `sphinx`, `griffin`, `eagle`) and of ext/south-west/beasts.js delegate
 * here. Like the sculpted figure (kit/figure/), a beast is lofted and carved, not stacked from solids, and has
 * three detail steps with budgets (README §3.7).
 *
 * Every beast stands on the origin of the current frame and faces +z, in the current material. Sizes are metres.
 * Each function returns key points in the current frame (the mouth for a chain, the crown for a lamp, the
 * withers for a wing).
 */
import { Finish } from './mesh.js';
import { skeleton, drawBody, farBody, resOf, resTable, CROWN, SPAN, TAIL } from './cat.js';
import { lionHead, faceOf } from './head.js';
import { drawMane } from './mane.js';
import { raisedWings } from './wing.js';

export { CROWN, SPAN };

/** The detail a beast gets when the caller names none: small ones (an attribute at a statue's foot) stay cheap. */
function detailOf(o, u) {
  if (o.detail) return o.detail;
  return u < 0.6 ? 'low' : 'medium';
}

/**
 * A big cat. `h`: the height of the withers of the standing beast (metres; the default 1.1), or `total`: the
 * height to the crown of the head in the chosen pose. `pose`: `'stand'` | `'sit'` | `'lie'`.
 *
 * Options: `detail` (`'low'` | `'medium'` | `'high'`; default medium, low under 0.6 m), `mane` (`true` = `'full'`,
 * `'short'`, `'fringe'`, `'curls'`, `false` = a lioness), `face` (`'classical'` | `'lioness'` | `'archaic'`),
 * `open` (degrees the jaw drops; `true` = 16), `turn` (head turned towards +x, degrees), `bow` (head lowered),
 * `ball` (`true` | `'L'` | `'R'`: a forepaw on a ball, standing or seated; `orb: false` leaves the ball out for
 * something of the caller's, a cub), `paws: 'crossed'` (lying), `tail` (+1 | -1: the
 * side it lies or curls to), `girth`, `brawn`, `lean` (0..1: how far the ribs show), `seed`, `finish: false`.
 *
 * Returns `{ head, crown, mouth, nose, chin, withers, back, chest, ball, u, S }` in the current frame (`ball`:
 * `{ c, r }`, the centre and radius of the ball under the paw, or null).
 * @param {import('../geo.js').Geo} g
 * @param {Object} [o]
 */
export function bigCat(g, o = {}) {
  const pose = o.pose === 'sit' || o.pose === 'lie' ? o.pose : 'stand';
  const u = o.total ? o.total / CROWN[pose] : o.h || 1.1;
  const maned = o.mane !== false && o.mane !== 'none' && o.mane !== 'fringe';
  const face = faceOf(o.face || (maned ? 'classical' : 'lioness'));
  const S = skeleton(u, { ...o, pose, headU: face.size * (o.headSize || 1) });
  const H = { C: S.headC, R: S.Rh, hs: S.hs };
  const out = {
    u,
    S,
    head: S.headC,
    crown: [S.headC[0], S.headC[1] + S.hs * (maned ? 1.2 : 1.0), S.headC[2] - S.hs * 0.1],
    mouth: [S.headC[0] + Math.sin((S.turn * Math.PI) / 180) * S.hs * 1.45, S.headC[1] - S.hs * 0.35, S.headC[2] + Math.cos((S.turn * Math.PI) / 180) * S.hs * 1.45],
    withers: S.trunk.at(6, 0),
    back: S.trunk.at(4, 0),
    chest: S.trunk.at(7, Math.PI),
    ball: S.ball,
  };
  const r = resOf(g, detailOf(o, u));
  if (r < 0) {
    farBody(g, S, { maned });
    return out;
  }
  const R = resTable(g, r);
  const F = new Finish(g, u * 1.4, o.finish !== false);
  drawBody(g, F, S, R, o);
  // the ears of a maned lion are lost in the mane
  const hp = lionHead(g, F, H, R, { face, open: o.open, tongue: o.tongue, ears: o.ears === undefined ? !maned : o.ears });
  if (o.mane !== false && o.mane !== 'none') drawMane(g, F, S, H, R, { ...o, at: hp });
  out.mouth = hp.mouth;
  out.nose = hp.nose;
  out.chin = hp.chin;
  out.brow = hp.brow;
  if (!maned) out.crown = hp.crown;
  out.mouthSide = hp.mouthSide;
  out.F = F;
  out.R = R;
  return out;
}

/**
 * A winged lion sitting on its haunches (the "griffins" of Bank Bridge): the big cat seated, a lioness with a
 * fringe of curls round the jaw unless `mane` says otherwise, and a pair of wings raised from the shoulders in
 * the material `wingMat` (gilded there). `wing`: the reach of a wing in units (1.28); `splay`, `sweep`: degrees
 * the wings open outwards and lean back; `wingWide` (1.6: broad feathers that overlap, the heavy wing of the
 * casting) and `wingLong` (1.2) are factors on the width and the length of the flight feathers. The other
 * options are those of `bigCat`. Returns its key points and `wingTips`.
 * @param {import('../geo.js').Geo} g
 * @param {Object} [o]
 */
export function wingedLion(g, o = {}) {
  // a heavy smooth beast: a deep chest, strong legs, no ribs showing
  const c = bigCat(g, { pose: 'sit', mane: 'fringe', girth: 1.14, brawn: 1.22, lean: 0.15, tailPath: TAIL.sitOver, ...o });
  const S = c.S, u = c.u;
  const far = !c.R;
  if (o.wingMat) g.push().mat(o.wingMat);
  // gilding takes no weathering
  const F = far ? null : o.wingMat ? new Finish(g, u * 1.4, false) : c.F;
  // the wings grow from the points of the shoulders, cover the shoulder blades and stand over the back
  const w = raisedWings(g, F || new Finish(g, u, false), { at: [0, 0.8 * u, 0.03 * u], half: 0.245 * u, len: (o.wing || 1.28) * u, r: far ? -1 : c.R.r, splay: o.splay, sweep: o.sweep, long: o.wingLong || 1.2, wide: o.wingWide || 1.6 });
  if (o.wingMat) g.pop();
  c.wingTips = w.tips;
  return c;
}
