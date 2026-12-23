/**
 * Drawing the chariot groups: the baked sculpts at their places (`layout.js`), kit figures for the ones that have not come,
 * and the harness between the horses and the car, which no sculpt can carry because it belongs to all of them.
 */
import { drawSculpt } from '../../../../world/landmark/sculpt.js';
import POINTS from './sculpts/points.js';

const D = Math.PI / 180;

/** Draw `list` (figures of layout.js) in the current frame and material. `fars`: `{ name: far level }`. */
export function drawFigures(g, env, list, fars, standIn = simple) {
  for (const q of list) {
    g.push().at(q.at[0], q.at[1], q.at[2]).rotY(q.yaw || 0).rotZ(q.roll || 0).scale(q.s || 1);
    if (q.mirror) g.mirrorX();
    if (!drawSculpt(g, env, q.name, { far: fars[q.name], height: 3.6 })) g.withLod(g.near ? 'mid' : 'far', () => standIn(g, q));
    g.pop();
  }
}

/** What stands for a sculpt that is missing or still on its way. */
function simple(g, q) {
  if (/inner|middle|outer/.test(q.name)) g.horse({ h: 2.9, pose: { base: /staff/.test(q.name) ? 'walk' : 'prance' }, tail: true });
  else if (/car$/.test(q.name)) g.cyl({ r: 0.9, r2: 1.1, h: 2.6, y: 0.9, segments: 9 });
  else if (/trophy|spray|leaning/.test(q.name)) g.trophy({ h: 3.5 });
  else if (/spandrel|glory$|genius|victory/.test(q.name)) g.figure({ h: 3.4, pose: 'victory', robe: 'long', female: true, wings: true });
  else g.figure({ h: 3.4, pose: 'stand', robe: 'short', helmet: true });
}

/** A point of the figure's own frame in the frame of the group. */
export function placed(q, p) {
  const s = q.s || 1, a = (q.yaw || 0) * D, x = p[0] * s * (q.mirror ? -1 : 1), z = p[2] * s;
  return [q.at[0] + x * Math.cos(a) + z * Math.sin(a), q.at[1] + p[1] * s, q.at[2] - x * Math.sin(a) + z * Math.cos(a)];
}

/**
 * The points of a horse the harness hangs on, in the frame of the group: `in`, `out` = the rings of the girth on the side of
 * the axis and away from it, `bitIn`, `bitOut` = the ends of the bit.
 */
export function rings(q) {
  const P = POINTS[q.name];
  if (!P) return null;
  // a horse standing on +x has its right side towards the axis, and so has its mirrored twin on the other side
  return { in: placed(q, P.backR), out: placed(q, P.backL), bitIn: placed(q, P.bitR), bitOut: placed(q, P.bitL) };
}

/** A strap or a chain hanging from `a` to `b`, `sag` metres deep, `r` thick. */
export function hang(g, a, b, sag, r) {
  const n = g.near ? 8 : 4, path = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    path.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (b[2] - a[2]) * t]);
  }
  g.tube({ path, r, segments: g.near ? 5 : 3 });
}
