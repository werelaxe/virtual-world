/**
 * The timber warehouses of New Holland on the Moika, 1765 on, Chevakinsky and Vallin de la Mothe
 * (docs/style/landmarks.md §3.26): the two long ranges either side of the Arch, the eastern one bending round the
 * corner of the island onto the Kryukov Canal. Bare red brick, never plastered, granite plinth and string
 * course, white cornice, an arcade of tall blind arches (see `ext/south-west/warehouse.js`). The pavilions that
 * flank the Arch stay plain brick behind its granite columns (model `new-holland`).
 *
 * Local frame: origin = the middle of the two ranges, +z = towards the Moika (197.9°, the Arch's front).
 */
import { brickRanges } from '../../../world/landmark/ext/south-west/warehouse.js';
import { toLocal } from '../../../world/landmark/frame.js';

export const meta = {
  id: 'new-holland-warehouses',
  name: 'Новая Голландия: лесные склады',
  replaces: [97821643, 97821653],
  at: { e: -1393.5, n: -1140.0 },
  facing: 197.9,
  ground: 'curb',
  radius: 155,
  height: 21.5,
  flood: { color: '#FFD9A8', strength: 0.8 },
  studio: { detail: [8, 10, 51, 30, 20, 8] },
};

/** The front of the Arch (planar e, n), to leave its flanking pavilions plain. */
const ARCH = { e: -1401.45, n: -1191.65 };

export function build(k, env) {
  const g = k.geo(env);
  const arch = env.frame ? toLocal(env.frame, ARCH.e, ARCH.n) : [8.3, 51.6];
  brickRanges(k, g, env, {
    ids: meta.replaces,
    round: 15,
    blank: (mid, len) => len < 10 && Math.hypot(mid[0] - arch[0], mid[1] - arch[1]) < 14,
  });
  return g;
}
