/**
 * The armature of a sculpt: the figure kit of the city (src/world/landmark/kit/figure) run off the browser at its
 * highest detail for one spec, returned as a triangle soup with its skeleton. The skeleton (joints, the head
 * frame, the hands) is what the carving spec of a statue hangs its fields on.
 */
import { createKit } from '../../../src/world/landmark/kit/index.js';
import { drawFigure } from '../../../src/world/landmark/kit/figure/index.js';
import { Finish } from '../../../src/world/landmark/kit/figure/mesh.js';
import { POSES } from '../../../src/world/landmark/kit/sculpture.js';
import { handItem } from '../../../src/cities/spb/landmarks/summer-garden/carving.js';

/**
 * Build the kit figure of a spec (the shape of an entry of summer-garden/specs.js).
 * @param {Object} s the spec @param {{H: number, seed?: number, quality?: number, items?: boolean}} o
 * @returns {{pos: Float32Array, nrm: Float32Array, idx: Uint32Array, S: Object, ranges: Array}} figure frame:
 *   origin between the feet, y up, facing +z, metres. `ranges` = `[name, firstTriangle, endTriangle]` per stage.
 */
export function kitFigure(s, o) {
  const k = createKit();
  const g = k.geo({ lod: 'near', quality: o.quality || 1 });
  g.mat(k.mat(k.KIND.marble, '#ECE9E1'));
  const H = o.H;
  const P = { ...POSES.stand, ...(s.pose || {}) };
  const opts = {
    h: H, female: !!s.f, robe: s.robe || 'none', hem: s.hem, mantle: s.mantle, cloak: s.cloak, hair: s.hair, beard: s.beard,
    headdress: s.hd, build: s.build, holdR: s.holdR, holdL: s.holdL, support: s.support, sandals: s.sandals,
    detail: 'high', seed: s.seed || o.seed || 1, sleeves: s.sleeves, handR: s.handR, handL: s.handL,
  };
  const ranges = [];
  const fig = drawFigure(g, opts, P);
  ranges.push(['figure', 0, g.ni / 3]);
  if (o.items !== false) {
    const F = new Finish(g, H, true);
    for (const [side, item] of [[-1, s.itemR], [1, s.itemL]]) {
      if (!item) continue;
      const t0 = g.ni / 3;
      const [type, opt] = Array.isArray(item) ? item : [item, {}];
      const A = side < 0 ? P.armR : P.armL;
      const shape = (A && !Array.isArray(A) && A.hand) || 'hold';
      handItem(g, F, fig.S, fig.R, side, shape, type, opt || {});
      ranges.push([type, t0, g.ni / 3]);
    }
  }
  const m = g.finish();
  const pos = new Float32Array(m.attributes.position);
  const nrm = new Float32Array(m.count * 3);
  for (let i = 0; i < m.count * 3; i++) nrm[i] = m.attributes.normal[i] / 127;
  return { pos, nrm, idx: new Uint32Array(m.index), S: fig.S, ranges };
}

import { resOf, resTable, skeleton, torso, neck, arm, leg, foot } from '../../../src/world/landmark/kit/figure/body.js';

/**
 * Only the body of the kit figure, nude and without head and hands (a sculpt carves those itself on the kit's
 * skeleton): torso, neck, arms to the wrists, legs, feet. `pose` is a kit pose; `parts` chooses what is drawn.
 * @param {{H: number, female?: boolean, build?: string, pose: Object, quality?: number, parts?: string[], rig?: Function}} o
 *   `rig(S)` may move the joints of the kit's skeleton before the body is drawn on it: a statue seen in photographs
 *   has its own proportions and its own sway, and it is simpler to say where a knee is than to find the angles.
 * @returns {{pos: Float32Array, nrm: Float32Array, idx: Uint32Array, S: Object}}
 */
export function kitBody(o) {
  const k = createKit();
  const g = k.geo({ lod: 'near', quality: o.quality || 1 });
  g.mat(k.mat(k.KIND.marble, '#ECE9E1'));
  const H = o.H;
  const P = { ...POSES.stand, ...(o.pose || {}) };
  const R = resTable(g, Math.max(0, resOf(g, 'high')));
  const F = new Finish(g, H, false);
  const S = skeleton(H, P, { female: !!o.female, build: o.build });
  if (o.rig) o.rig(S);
  const parts = o.parts || ['torso', 'neck', 'arms', 'legs', 'feet'];
  if (parts.includes('torso')) torso(g, F, S, R, { y0: 0.46 });
  if (parts.includes('neck')) neck(g, F, S, R, {});
  for (const side of [-1, 1]) {
    if (parts.includes('arms')) arm(g, F, S, R, side, {});
    if (parts.includes('legs')) leg(g, F, S, R, side, { trousers: 0, trTo: 0, boot: 0, from: 0 });
    if (parts.includes('feet')) foot(g, F, S, R, side, {});
  }
  const m = g.finish();
  const pos = new Float32Array(m.attributes.position);
  const nrm = new Float32Array(m.count * 3);
  for (let i = 0; i < m.count * 3; i++) nrm[i] = m.attributes.normal[i] / 127;
  return { pos, nrm, idx: new Uint32Array(m.index), S };
}
