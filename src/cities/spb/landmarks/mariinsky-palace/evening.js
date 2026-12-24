/**
 * Mariinsky Palace after dark. After three night photographs: small lamps on the ledge of the ground floor graze the
 * order, so the feet of the pilasters are the brightest and the light dies upwards; the rusticated floor stays dim, the
 * porch is evenly bright, the panels of the attic are lit from their own foot, the gables glow. The kit washes a wall
 * evenly; this pass writes that rhythm into the floodlight weight of every vertex, the same at all three levels.
 */
import { KIND } from '../../../../world/landmark/mats.js';
import { PORCH, Y } from './plan.js';

/** Weight by height, `[y, weight]`: the wall between the pilasters, the order itself. */
const WALL = [[Y.ledge, 1.05], [Y.sill, 0.95], [12.5, 0.58], [Y.order, 0.36], [Y.cornice, 0.33], [Y.rail, 0.36], [22.4, 0.95], [24.8, 0.62], [25.8, 0.42], [Y.attic, 0.38]];
const ORDER = [[Y.ledge, 1.3], [Y.sill + 0.6, 1.28], [13, 0.74], [Y.order, 0.46]];
const GROUND = [[-0.4, 0.3], [Y.plinth, 0.4], [7.3, 0.58], [Y.ledge, 0.62]];

const at = (table, y) => {
  if (y <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) if (y <= table[i][0]) { const [a, b] = [table[i - 1], table[i]]; return a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]); }
  return table[table.length - 1][1];
};
const key = (r, g, b) => (r << 16) | (g << 8) | b;

export function evening(g, M) {
  const set = (...m) => new Set(m.map((q) => key(...q.rgb)));
  const order = set(M.order, M.capital), ground = set(M.rustic, M.joint, ...M.blocks, M.granite, M.redGranite, M.paving), porch = set(M.porch, M.urn), gable = M.tympanum.aux;
  for (let i = 0, k = 0; i < g.nv; i++, k += 4) {
    const kind = g.mt[k], w = g.mt[k + 3];
    if (!w || w === gable || kind === KIND.glass || kind === KIND.lamp || kind === KIND.gold) continue;
    const [x, y, z] = [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]], c = key(g.col[k], g.col[k + 1], g.col[k + 2]);
    let f;
    if (porch.has(c)) f = z < 4.4 && z > -0.5 && Math.abs(x) < PORCH - 0.9 && y < 7.4 ? 0.3 : 0.92;
    else if (ground.has(c) || y < Y.ledge - 0.35) f = at(GROUND, y);
    else f = at(order.has(c) ? ORDER : WALL, y);
    g.mt[k + 3] = Math.round(Math.min(255, w * f));
  }
}
