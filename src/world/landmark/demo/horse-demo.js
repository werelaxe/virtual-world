/**
 * `horse-demo`: a studio-only gallery of the carved horse (`npm run lm -- horse-demo`). Not part of any city
 * (registry.js lists it as a demo). Read it as a catalogue of `g.horse` and `g.rider` calls (kit/horse/api.js).
 *
 * The horses stand in profile, heads to +x (east), 2 m at the withers, on low plinths.
 * Front row (z = 0), left to right: the three builds standing square, bare: the light horse (Klodt's), the parade
 * horse (Falconet's, the chariot teams), the cob (Trubetskoy's); then the poses on the parade horse: stand under
 * full tack, walk, trot with a flying mane and a streaming tail, prance, levade, pesade (the tail swept down to
 * the ground as the third support), and the light horse rearing with its ears laid back and its mouth open.
 * Back row (z = -8): the parade horse at the medium and the low detail, the same low horse as the mid and the far
 * level draw it, a horse with its neck arched and its head turned, one under a shabrack and one under a skin, and
 * three riders: an emperor at a walk, a rider on a rearing horse given by the old pose numbers, a heavy rider on
 * the cob with a docked tail.
 */

export const meta = {
  id: 'horse-demo',
  name: 'Скульптура: каталог лошадей',
  at: { e: 0, n: 0 },
  facing: 180,
  radius: 34,
  height: 8,
  studio: { detail: [-16, 1.7, 0, 6.5, 0, 6] },
};

const H = 2;
const STEP = 4;

export function build(k, env) {
  const g = k.geo(env);
  const M = k.M;
  const bronze = M.statueBronze || k.mat(k.KIND.patina, '#4A5145');
  const place = (i, row, fn, len = 3.2) => {
    g.push().at((i - 4.5) * STEP, 0, row ? -8 : 0);
    g.mat(M.granitePink);
    g.box({ w: len, d: 1.3, h: 0.3 });
    g.at(0, 0.3, 0).rotY(90);
    g.mat(bronze);
    fn();
    g.pop();
  };

  /* front row: builds, then poses */
  place(0, 0, () => g.horse({ h: H, build: 'light', pose: 'square', detail: 'high', seed: 3 }));
  place(1, 0, () => g.horse({ h: H, build: 'parade', pose: 'square', detail: 'high', seed: 5 }));
  place(2, 0, () => g.horse({ h: H, build: 'cob', pose: 'square', detail: 'high', seed: 7 }));
  place(3, 0, () => g.horse({ h: H, pose: 'stand', detail: 'high', tack: { bridle: true, cloth: true, saddle: true, girth: true, breast: true, shoes: true }, seed: 9 }));
  place(4, 0, () => g.horse({ h: H, pose: 'walk', detail: 'high', seed: 11 }));
  place(5, 0, () => g.horse({ h: H, pose: 'trot', detail: 'high', mane: 'fly', tail: 'stream', seed: 13 }));
  place(6, 0, () => g.horse({ h: H, pose: 'prance', detail: 'high', seed: 15 }));
  place(7, 0, () => g.horse({ h: H, pose: 'levade', detail: 'high', tail: 'ground', seed: 17 }));
  place(8, 0, () => g.horse({ h: H, pose: 'pesade', detail: 'high', tail: 'ground', seed: 18 }));
  place(9, 0, () => g.horse({ h: H, build: 'light', pose: { base: 'rear', mouth: 16, ears: -0.8, turn: 14 }, detail: 'high', tail: 'ground', tack: { bridle: { reins: false } }, seed: 19 }));

  /* back row: detail levels, neck and head, cloths, riders */
  place(0, 1, () => g.horse({ h: H, pose: 'stand', detail: 'medium', seed: 5 }));
  place(1, 1, () => g.horse({ h: H, pose: 'stand', detail: 'low', seed: 5 }));
  place(2, 1, () => {
    // what the mid and the far level draw, side by side with the near ones
    g.push().at(-0.75, 0, 0);
    g.withLod('mid', () => g.horse({ h: H * 0.5, pose: 'stand', seed: 5 }));
    g.pop();
    g.push().at(0.75, 0, 0);
    g.withLod('far', () => g.horse({ h: H * 0.5, pose: 'stand', seed: 5 }));
    g.pop();
  });
  place(3, 1, () => g.horse({ h: H, pose: { base: 'brace', turn: 30, arch: 26, head: 10 }, detail: 'high', mane: { style: 'fall', side: 1 }, seed: 21 }));
  place(4, 1, () => g.horse({ h: H, pose: 'walk', detail: 'high', tack: { bridle: true, cloth: 'shabrack', girth: true }, mane: 'short', seed: 23 }));
  place(5, 1, () => g.horse({ h: H, build: 'light', pose: { base: 'stand', neck: 10, arch: 10 }, detail: 'high', tack: { cloth: 'skin' }, seed: 25 }));
  place(6, 1, () => g.rider({
    h: H, pose: 'walk', detail: 'high', seed: 27,
    tack: { bridle: true, cloth: 'shabrack', saddle: true, girth: true, breast: true },
    rider: { detail: 'high', robe: 'short', cloak: true, headdress: 'wreath', hair: 'curls', pose: { base: 'ride', armR: [82, 35, 8] }, holdR: { type: 'staff', h: 0.14 }, seed: 13 },
  }));
  place(7, 1, () => g.rider({
    h: H, detail: 'high', tail: 'ground', seed: 29,
    // the numbers the Bronze Horseman has always been posed with: body pitch and `[upper, lower]` leg pairs
    pose: { base: 'rear', pitch: 38, FL: [72, -115], FR: [55, -100], HL: [16, -22], HR: [6, -8], neck: 24, turn: 7 },
    tack: { bridle: true, cloth: 'skin' },
    rider: { detail: 'high', robe: 'short', cloak: true, headdress: 'wreath', hair: 'curls', pose: { base: 'command', armR: [84, 22, 4], armL: [30, 15, 70], look: -6 }, handR: 'open', seed: 17 },
  }));
  place(8, 1, () => g.rider({
    h: H, build: 'cob', detail: 'high', tail: 'dock', seed: 31,
    pose: { base: 'stand', neck: -12, head: 20 },
    tack: { bridle: true, cloth: true, saddle: true, girth: true },
    rider: { detail: 'high', robe: 'coat', coatLen: 0.32, fur: true, headdress: 'cap', beard: 'long', hair: 'short', build: 'heroic', seed: 29 },
  }));
  return g;
}
