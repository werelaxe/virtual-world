/**
 * Троицкий мост: the two granite obelisks at its left-bank (Suvorov Square) end, the one thing of the bridge that
 * the bridges layer (src/world/bridges/build.js, `Троицкий мост` in src/world/bridges/types.js) does not draw.
 * Dossier docs/style/landmarks.md §4.2: "at the left-bank end two granite obelisks with bronze ship prows and
 * gilt double-headed eagles". The deck, the steel spans, the granite arcade, the swirling railing and the
 * candelabra belong to the bridges layer; the raised leaf is runtime state.
 *
 * Local frame: origin = the south end of the bridge axis (baked bridge 100, bake of 2026-12: planar 755.43, 825.72,
 * on the Palace Embankment line); +z = 157° (off the bridge onto Suvorov Square), +x = 67° (upstream side). The
 * deck reaches 17.2 m to the upstream side of the mapped way and 7.3 m downstream (the baked outline); the
 * obelisks stand on the corners where the bridge railing meets the embankment parapet, 1.5 m short of the end.
 *
 * Form and measures: trinity-bridge/obelisk.js, after photographs.
 */
import { OBELISK, obelisk, obeliskCollision, obeliskSculpts } from './trinity-bridge/obelisk.js';

const OBELISKS = [
  { x: 17.45, z: 1.5 },
  { x: -7.55, z: 1.5 },
];
export const meta = {
  id: 'trinity-bridge',
  name: 'Троицкий мост',
  replaces: [],
  at: { e: 755.43, n: 825.72 },
  facing: 157,
  ground: 'curb',
  radius: 22,
  nearTo: 90,
  midTo: 420,
  height: OBELISK.top,
  flood: { color: '#FFE2BC', strength: 1.1, axes: true },
  studio: { detail: [17.45, 8, 1.5, 6, 160, 18] },
};

export const sculpts = (q) => obeliskSculpts(q);

export function build(k, env) {
  const g = k.geo(env);
  for (const o of OBELISKS) {
    g.push().at(o.x, 0, o.z);
    obelisk(g, k, env);
    g.pop();
  }
  return g;
}

export function collision(c) {
  for (const o of OBELISKS) obeliskCollision(c, o.x, o.z);
}
