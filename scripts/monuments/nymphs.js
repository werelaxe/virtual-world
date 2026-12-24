/** The three sea nymphs with the globe at the gate of the Admiralty: Pudost stone, F. F. Shchedrin, 1812-1813. The six women are three models carved twice (photographs of both
 * groups: the same turn, the same folds); only the globe is another one: its bands rise to the right on the right hand of the arch and fall to the right on the other (`nymphs-left.js`). */
import * as front from './nymphs/front.js';
import * as left from './nymphs/left.js';
import * as right from './nymphs/right.js';
import { N2, R, L, N6, N7, N10, globe, add, V, M3 } from './nymphs/base.js';

export const BOUNDS = [-0.86, -0.13, -0.56, 0.86, 2.47, 0.78];
export const CLOSED = true;
export const FINE = 1.46;
/** The faces are cast finer: eyes, nose and lips. */
export const CLOSE = [front, left, right].map(({ HEAD: h }) => {
  const P = [-1, 1].flatMap((s) => [0.024, -0.084].flatMap((y) => [0.055, 0.118].map((z) => V.add(h.at, M3.apply(h.R, V.mul([0.052 * s, y, z], h.s)))))), of = (f) => [0, 1, 2].map((k) => f(...P.map((p) => p[k])));
  return { box: [...of(Math.min), ...of(Math.max)], rounds: 2 };
});
const cam = (yaw, pitch, o = {}) => ({ yaw, pitch, dist: 14, target: [0, 1.2, 0], span: 2.7, aspect: 0.8, ...o });
export const VIEWS = { n2: N2.view(13.4), r: R.view(21), l: L.view(25), n6: N6.view(10.5), n7: N7.view(9.2), n10: N10.view(4.6), front: cam(0, -10), left: cam(-90, -10), right: cam(90, -10), back: cam(180, 0), half: cam(-45, -15), other: cam(45, -15), above: cam(20, 25) };

export function build(params = {}) {
  const parts = params.parts || ['all'], has = (p) => parts.includes(p) || parts.includes('all'), list = [];
  if (has('globe')) list.push([globe(params.turn), 0.003]);
  for (const [name, who] of [['front', front], ['left', left], ['right', right]]) {
    const own = parts.filter((p) => p.startsWith(name + '-')).map((p) => p.slice(name.length + 1));
    if (has(name)) list.push(...who.build(own.length ? own : ['all']));
  }
  return add(list[0][0], list.slice(1));
}
