/**
 * The promenade before the Nakhimov School: along the river side of the road rounded granite bollards 0.86 m high, 3.7 m
 * apart, with a heavy chain hanging between each two of them (KartaView panorama of 2018, measured against the front of the
 * school). The young lindens behind them belong to the vegetation (`rows` of src/world/vegetation/gardens.js), the crook
 * posts on both kerbs to the lamps (`HISTORIC_POSTS` of src/world/lamps/place.js).
 *
 * Local frame: that of nakhimov-school.js moved out to the line of the chain, 23.3 m before the front; +x = north-west,
 * down the Bolshaya Nevka, +z = the river.
 */
/** The first bollard, their spacing and number, height and radius. */
export const QUAY = { x0: -56, step: 3.7, count: 28, h: 0.86, r: 0.15 };

export const meta = {
  id: 'nakhimov-embankment',
  name: 'Петроградская набережная',
  replaces: [],
  at: { e: 1160.47, n: 1876.4 },
  facing: 65.08,
  ground: 'curb',
  radius: 60,
  height: QUAY.h,
  nearTo: 90,
  midTo: 260,
  flood: null,
  studio: { detail: [-20, 0.5, 0, 9, 200, 8] },
};

export function build(k, env) {
  const g = k.geo(env);
  const stone = k.mat(k.KIND.stone, '#A79F95'), iron = k.mat(k.KIND.iron, '#2A2A2B');
  const { x0, step, count, h, r } = QUAY, z = 0;
  if (g.far) { // never seen: `midTo` is past the size of a pixel. One low strip stands for the row
    g.mat(stone).box({ w: step * (count - 1), h: 0.3, d: 0.1, x: x0 + (step * (count - 1)) / 2, z, open: 'b' });
    return g;
  }
  // the row is so low that the middle level stands close to the eye too: its bollards stay round
  g.mat(stone);
  for (let i = 0; i < count; i++) {
    const x = x0 + i * step;
    g.lathe({ profile: g.near ? [[r * 1.08, 0], [r, h - 0.16], [r * 0.86, h - 0.07], [r * 0.5, h - 0.015], [0, h]] : [[r * 1.06, 0], [r * 0.9, h - 0.08], [0, h]], segments: g.near ? 12 : 9, x, z });
  }
  g.mat(iron);
  const top = h - 0.2, sag = 0.36, links = 20;
  for (let i = 0; i + 1 < count; i++) {
    const a = x0 + i * step + r, w = step - 2 * r;
    const at = (t) => [a + w * t, top - sag * 4 * t * (1 - t), z];
    if (!g.near) {
      g.tube({ path: [at(0), at(0.25), at(0.5), at(0.75), at(1)], r: 0.03, segments: 3 });
      continue;
    }
    for (let j = 0; j < links; j++) {
      const t = (j + 0.5) / links, [x, y] = at(t), tilt = (Math.atan2(-sag * 4 * (1 - 2 * t), w) * 180) / Math.PI;
      const flat = j % 2 === 0;
      g.push().at(x, y, z).rotZ(tilt).box({ w: (w / links) * 1.35, h: flat ? 0.024 : 0.085, d: flat ? 0.085 : 0.024, y: flat ? -0.012 : -0.0425 });
      g.pop();
    }
  }
  return g;
}

export function collision(c) {
  for (let i = 0; i < QUAY.count; i++) c.cylinder({ x: QUAY.x0 + i * QUAY.step, z: 0, r: QUAY.r, y0: 0, y1: QUAY.h });
}
