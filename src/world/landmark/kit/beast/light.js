/**
 * Night light for one of several statues in a model. The landmark shader models marble, bronze, patina and gilding with
 * lamps that stand round the vertical axis of the MODEL: of four lions that look at the middle of a bridge it lights
 * the backs. With `meta.flood = { …, axes: true }` the shader reads the uv of these kinds as the offset (x, z) from the
 * axis of the statue itself, and this function writes it.
 *
 *   const from = g.nv;
 *   drawSculpt(g, env, 'lion-bridge', …);
 *   ownLight(g, from);
 *
 * With `axes: true` every part of the model in one of these four kinds needs the call, small ones included; a part with
 * a pattern keeps its uv (the shader does not read an offset there).
 */
import { KIND } from '../../mats.js';

const LIT = [KIND.marble, KIND.bronze, KIND.patina, KIND.gold];

/** Light what was drawn since vertex `from` from round the middle of its own plan. */
export function ownLight(g, from) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  const own = (i) => LIT.includes(g.mt[i * 4]) && !g.mt[i * 4 + 1];
  for (let i = from; i < g.nv; i++) {
    if (!own(i)) continue;
    const x = g.pos[i * 3], z = g.pos[i * 3 + 2];
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    z0 = Math.min(z0, z);
    z1 = Math.max(z1, z);
  }
  if (!(x1 >= x0)) return;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  for (let i = from; i < g.nv; i++) {
    if (!own(i)) continue;
    g.uvs[i * 2] = g.pos[i * 3] - cx;
    g.uvs[i * 2 + 1] = g.pos[i * 3 + 2] - cz;
  }
}
