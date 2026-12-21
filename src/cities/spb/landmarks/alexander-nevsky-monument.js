/**
 * Памятник Александру Невскому на площади Александра Невского (2002, sculptor V. Kozenyuk [K]). Dossier:
 * docs/style/landmarks.md §3.25, "Alexander Nevsky Square": the prince in mail and cloak on a standing horse,
 * a long spear upright in his right hand, on a pink granite pedestal; ≈ 10 m in all [E].
 *
 * Local frame: origin = the mapped memorial node in the middle of the round lawn (59.92360, 30.38536 [M]);
 * +z = azimuth 290° [E], the way the rider looks: up Nevsky Prospekt towards the city.
 *
 * Pedestal [E]: a granite step, a tall pink die with a cornice, the name in bronze letters on the front;
 * the rider ≈ 5.5 m. The generic statue the props system would put on the node is cleared.
 */
import { fineRider } from '../../../world/landmark/ext/isaac-admiralty/index.js';

const TOP = 4.9;

export const meta = {
  id: 'alexander-nevsky-monument',
  name: 'Памятник Александру Невскому',
  replaces: [],
  at: { e: 3880.29, n: -1717.53 },
  facing: 290,
  ground: 'curb',
  radius: 6,
  height: 10.6,
  clear: [{ r: 4, props: true }],
  flood: { color: '#FFE6C4', strength: 1.1 },
  studio: { detail: [0, 6.5, 0, 9, 40, 8] },
};

export function build(k, env) {
  const g = k.geo(env);
  const K = k.KIND;
  const grey = k.mat(K.stone, '#857F7A');
  const pink = k.mat(K.stone, '#B27A6C');
  // the cast bronze: dark olive-brown patina, greener in the folds (as polished metal it read as a black cut-out)
  const bronze = k.M.statueBronze;
  const gilt = k.mat(K.bronze, '#9C8A5C');

  /* the pedestal: two granite steps, a pink die narrowing a little, a cornice and a top slab */
  g.flood(0.9);
  g.mat(grey);
  g.box({ w: 5.0, h: 0.3, d: 6.6 });
  g.box({ w: 4.3, h: 0.3, d: 5.9, y: 0.3 });
  g.mat(pink);
  g.box({ w: 3.5, h: 0.6, d: 5.1, y: 0.6 });
  if (g.far) g.box({ w: 3.0, h: TOP - 1.2, d: 4.6, y: 1.2 });
  else {
    // the die, a plinth moulding at its foot
    g.box({ w: 3.2, h: 0.2, d: 4.8, y: 1.2 });
    g.box({ w: 3.0, h: TOP - 1.95, d: 4.6, y: 1.4 });
    g.box({ w: 3.3, h: 0.25, d: 4.9, y: TOP - 0.55 });
    g.box({ w: 3.5, h: 0.3, d: 5.1, y: TOP - 0.3 });
  }

  /* the name on the front */
  if (!g.far) {
    g.text({ text: 'АЛЕКСАНДРЪ\nНЕВСКIЙ', h: 0.3, w: 2.6, x: 0, y: 3.05, z: 2.3 + 0.04, mat: gilt, font: 'serif', spacing: 0.08 });
  }

  /* the rider: a horse standing square, the prince upright in mail and helmet, cloak, the spear upright */
  g.mat(bronze).flood(1.05); // dull patina takes the floodlight more than polished metal did (1.3)
  g.push().at(0, TOP, -0.1).scale(1.08, 1, 1);
  // from 600 m on (the mid level) the rider is a few pixels: its silhouette is enough
  const rider = () => fineRider(g, {
    h: 3.1,
    pose: { base: 'stand', neck: 14 },
    rider: {
      robe: 'short',
      cloak: true,
      helmet: true,
      beard: 'short',
      detail: 'high',
      seed: 19,
      pose: { base: 'ride', armR: [32, 28, 70], armL: [35, 15, 60], look: 0 },
      holdR: { type: 'spear', h: 1.35 },
    },
  });
  if (g.near) rider();
  else g.withLod('far', rider);
  g.pop();
  return g;
}

export function collision(c) {
  c.box({ x: 0, z: 0, w: 5.0, d: 6.6, y0: 0, y1: 0.3 });
  c.box({ x: 0, z: 0, w: 4.3, d: 5.9, y0: 0.3, y1: 0.6 });
  c.box({ x: 0, z: 0, w: 3.5, d: 5.1, y0: 0.6, y1: TOP });
}
