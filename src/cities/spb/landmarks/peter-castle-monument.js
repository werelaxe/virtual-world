/**
 * Памятник Петру I у Михайловского замка («Прадеду правнук»): modelled by Bartolomeo Carlo Rastrelli in the
 * 1740s, set up by Paul I in 1800. Dossier: docs/style/landmarks.md §3.14, "Surroundings".
 *
 * Local frame: origin = the dossier's point (59.93921, 30.33854 [M]) on the axis of the castle's south front,
 * 140 m in front of it; +z = 161°, the way the horse walks (away from the castle, down the alley).
 *
 * A calm equestrian statue, the opposite of the Bronze Horseman: a heavy horse at a walk with the left foreleg
 * raised; the rider upright in Roman armour and cloak, a baton in the outstretched right hand [K]. Horse and
 * rider ≈ 4.5 m on a pedestal ≈ 5 m, a tall narrow block faced with bands of pink, white and grey-green marble,
 * with two bronze reliefs (Poltava, Gangut) on the long sides and the inscription «ПРАДѢДУ ПРАВНУКЪ 1800» on
 * the front [K]. Pedestal sizes are estimates [E]; the reliefs are generic battle friezes.
 */
import { fineRider } from '../../../world/landmark/ext/isaac-admiralty/index.js';

const TOP = 5.1;

export const meta = {
  id: 'peter-castle-monument',
  name: 'Памятник Петру I у Михайловского замка',
  replaces: [],
  at: { lat: 59.93921, lon: 30.33854 },
  facing: 161,
  ground: 'curb',
  radius: 7,
  height: 9.8,
  clear: [{ r: 5.5, props: true, barriers: true }],
  flood: { color: '#FFE6C4', strength: 1.1 },
  studio: { detail: [0, 6.5, 0, 9, 40, 8] },
};

export function build(k, env) {
  const g = k.geo(env);
  const K = k.KIND;
  const granite = k.mat(K.stone, '#7E7A76');
  const pink = k.mat(K.marble, '#C08A80');
  const white = k.mat(K.marble, '#E6E2D8');
  const green = k.mat(K.marble, '#7F8C80');
  // the cast bronze: dark olive-brown patina, greener in the folds (as polished metal it read as a black cut-out)
  const bronze = k.M.statueBronze;
  const gilt = k.mat(K.bronze, '#9C8A5C');

  /* the pedestal: granite step, grey-green socle, a die in bands of pink and white, white cornice */
  g.flood(0.9);
  g.mat(granite);
  g.box({ w: 4.6, h: 0.45, d: 7.8 });
  g.mat(green);
  g.box({ w: 3.8, h: 0.75, d: 7.0, y: 0.45 });
  if (!g.far) g.box({ w: 3.95, h: 0.12, d: 7.15, y: 1.08 });
  const bands = [[pink, 1.2, 1.4], [white, 2.6, 0.35], [pink, 2.95, 1.25], [white, 4.2, 0.2]];
  for (const [mtl, y, h] of g.far ? [[pink, 1.2, 3.2]] : bands) {
    g.mat(mtl);
    g.box({ w: 3.0, h, d: 6.2, y });
  }
  g.mat(white);
  g.box({ w: 3.5, h: 0.32, d: 6.7, y: 4.4 });
  if (!g.far) g.box({ w: 3.75, h: 0.18, d: 6.95, y: 4.72 });
  g.mat(green);
  g.box({ w: 3.1, h: 0.2, d: 6.3, y: 4.9 });

  /* reliefs on the long sides and the inscription on the front */
  g.flood(1);
  for (const s of [-1, 1]) {
    g.push().at(s * 1.5, 1.55, 0).rotY(s * 90);
    g.mat(bronze);
    g.relief({ w: 4.2, h: 2.2, x: 0, y: 0, z: 0, seed: s > 0 ? 3 : 11, frame: 0.12, figures: 7 });
    g.pop();
  }
  g.push().at(0, 0, 3.1);
  g.mat(bronze);
  g.box({ w: 2.2, h: 1.1, d: 0.06, y: 2.3, z: 0.03 });
  g.text({ text: 'ПРАДѢДУ\nПРАВНУКЪ', h: 0.24, w: 2.0, x: 0, y: 2.92, z: 0.08, mat: gilt, font: 'serif', spacing: 0.05 });
  g.text({ text: '1800', h: 0.22, w: 1.0, x: 0, y: 2.42, z: 0.08, mat: gilt, font: 'serif' });
  g.pop();

  /* the rider: a heavy horse at a walk, the left foreleg raised; Peter upright in armour, baton held out */
  g.mat(bronze).flood(1.05); // dull patina takes the floodlight more than polished metal did (1.3)
  // a heavy, broad horse: widened a fifth
  g.push().at(0, TOP, -0.2).scale(1.2, 1, 1);
  fineRider(g, {
    h: 2.55,
    pose: { base: 'walk', FL: [42, -62], neck: 2 },
    // Peter as a Roman emperor: armour over a short tunic, the mantle from the shoulders over the croup, the long
    // curls of the wig under a laurel wreath, the marshal's baton held out in the right hand
    rider: { robe: 'short', cloak: true, hair: 'curls', headdress: 'wreath', detail: 'high', seed: 13, pose: { base: 'ride', armR: [82, 35, 8], armL: [35, 15, 60], look: -8 }, holdR: { type: 'staff', h: 0.14 } },
  });
  g.pop();
  return g;
}

export function collision(c) {
  c.box({ x: 0, z: 0, w: 4.6, d: 7.8, y0: 0, y1: 0.45 });
  c.box({ x: 0, z: 0, w: 3.8, d: 7.0, y0: 0.45, y1: TOP });
}
