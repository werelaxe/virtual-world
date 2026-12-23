/**
 * Press a whole big cat on the clay: skeleton (the kit's own, cat.js), body, mane, face. The recipes (recipes.js) and
 * the previews go through here.
 */
import { skeleton, CROWN } from '../../src/world/landmark/kit/beast/cat.js';
import { faceOf } from '../../src/world/landmark/kit/beast/head.js';
import { pressBody } from './body.js';
import { pressMane } from './locks.js';
import * as lions from './face.js';
import * as guardian from './guardian.js';
import { humanFace } from './human.js';

const faces = { ...lions, ...guardian, humanFace };

/** The features of a face that a recipe may set directly. */
const FEATURES = ['size', 'long', 'wide', 'deep', 'brow', 'pads', 'eye', 'nose', 'cheek', 'chin', 'sad', 'smile', 'gaze', 'eyeX', 'eyeY', 'iris', 'jowl', 'fang', 'ear', 'plane', 'soft', 'grind', 'teeth'];

/**
 * @param {import('./clay.js').Clay} C
 * @param {Object} o the options of the kit's `bigCat` and those of body.js, face.js, locks.js
 * @returns {Object} `{ u, S, H, f, kp }`: the unit, the skeleton, the head frame, the face and its key points
 */
export function press(C, o = {}) {
  const pose = o.pose === 'sit' || o.pose === 'lie' ? o.pose : 'stand';
  const u = o.unit ? o.unit : o.total ? o.total / CROWN[pose] : o.h || 1;
  const f = { ...faceOf(o.face || 'classical') };
  for (const q of FEATURES) if (o[q] !== undefined) f[q] = o[q];
  const S = skeleton(u, { ...o, pose, headU: f.size * (o.headSize || 1) });
  const H = { C: S.headC, R: S.Rh, hs: S.hs, sy: o.headTall, sz: o.headDeep };
  if (o.body !== false) pressBody(C, S, o);
  const maned = o.mane !== false && o.mane !== 'fringe';
  if (o.mane === 'snails') guardian.guardianMane(C, S, H, o);
  else if (maned) pressMane(C, S, H, o);
  const kp = faces[o.head3 || 'lionFace'](C, H, f, { ears: !maned, ...o });
  if (o.dress) o.dress(C, S, H, o, kp);
  return { u, S, H, f, kp, C };
}
