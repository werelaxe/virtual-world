/**
 * The northern timber warehouse of New Holland along the Kryukov Canal ("Дом 12", from 1765;
 * docs/style/landmarks.md §3.26): the same bare red brick range as those on the Moika
 * (`ext/south-west/warehouse.js`), its corner onto the Admiralty Canal rounded.
 *
 * Local frame: origin = the middle of the outline, +z = towards the Kryukov Canal (azimuth 75.5°).
 */
import { brickRanges } from '../../../world/landmark/ext/south-west/warehouse.js';

export const meta = {
  id: 'new-holland-north',
  name: 'Новая Голландия: лесной склад',
  replaces: [-3164896],
  at: { e: -1342.0, n: -958.5 },
  facing: 75.5,
  ground: 'curb',
  radius: 80,
  height: 21.5,
  flood: { color: '#FFD9A8', strength: 0.8 },
  studio: { detail: [0, 10, 20, 30, 20, 8] },
};

export function build(k, env) {
  const g = k.geo(env);
  brickRanges(k, g, env, { ids: meta.replaces, round: 15 });
  return g;
}
