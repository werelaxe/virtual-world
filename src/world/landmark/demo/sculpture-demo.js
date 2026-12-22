/**
 * `sculpture-demo`: a studio-only gallery of the sculpted figure (`npm run lm -- sculpture-demo`). Not part of
 * any city (registry.js lists it as a demo). Read it as a catalogue of `figure` and `bust` calls.
 *
 * Front row (z = 0, x -16.5 .. 16.5, every 3 m, on pedestals), figures of different sex, age, dress and pose at
 * the detail of the statues people walk up to:
 *  -16.5 Abundance (the owner's marble of the Summer Garden: a clinging chiton, a mantle round the hips with its
 *        end blown out, the left hand at the breast, the horn of plenty, a diadem with feathers);
 *  -13.5 Flora in a peplos with an overfold; -10.5 Hercules; -7.5 Apollo in a chlamys with his lyre;
 *   -4.5 Saturn, an old man; -1.5 a matron (Ceres) in a himation, veiled; 1.5 a general in a cuirass and a cloak
 *        (bronze); 4.5 a man of the 18th century in a full-skirted coat and a wig (bronze); 7.5 an empress in a
 *        robe of state with the ermine mantle, the ribbon and the star (bronze); 10.5 a poet in a frock coat
 *        (bronze); 13.5 a field marshal of 1812 in uniform, a cloak wound round him (bronze); 16.5 a putto;
 *   19.5 Flora, 22.5 Saturn with the child he devours, 25.5 a bust of Apollo: three marbles of the Summer
 *        Garden, built to be compared with their photographs.
 * Back row (z = -4.5): Abundance at the medium and the low (attic) detail, a seated muse, a seated man in a fur
 * coat, a Venus with the mantle on her hips, a senator in a toga, a priest in a cassock, two busts.
 * Attribute row (z = -9): every attribute of the kit in the hands of small figures, and every headdress.
 * Third row (z = 7): colossal heads, one per face type, for looking at the carving of faces and hair.
 */

export const meta = {
  id: 'sculpture-demo',
  name: 'Скульптура: каталог фигур',
  at: { e: 0, n: 0 },
  facing: 180,
  radius: 34,
  height: 8,
  studio: { detail: [0, 2.6, 9, 0, 2.2, 0] },
};

/** A pedestal: plinth, die and cornice. */
function pedestal(g, M, w, h) {
  g.mat(M.granitePink);
  g.box({ w: w + 0.2, d: w + 0.2, h: 0.2 });
  g.box({ w, d: w, h: h - 0.35, y: 0.2 });
  g.box({ w: w + 0.16, d: w + 0.16, h: 0.15, y: h - 0.15 });
}

/** Abundance of the owner's photograph (see the head of this file). */
export const ABUNDANCE = {
  h: 1.95,
  female: true,
  pose: 'abundance',
  robe: { kind: 'long', cling: 1, deep: 1.25 },
  mantle: { wrap: 'swag', over: 'L', fly: 1, cling: 1, deep: 1.3, folds: 14 },
  sleeves: false,
  cloak: { style: 'shoulder', side: 'L', to: 0.545 },
  holdR: { type: 'cornucopia', rise: 0.13, lean: 0.1 },
  hair: { style: 'knot', locks: 2 },
  headdress: 'feathers',
  face: 'baroque',
  sandals: true,
  seed: 3,
};

/** A bronze portrait statue: a field marshal of 1812 in a cloak (the kind of Orlovsky's Kutuzov). */
export const MARSHAL = {
  h: 2.0,
  dress: 'uniform',
  build: 'stout',
  mantle: { wrap: 'diagonal', over: 'L', hem: 0.1, vol: 1.25, deep: 1.25, pull: 1.3 },
  cloak: { style: 'back', to: 0.1 },
  pose: { base: 'contrapposto', armL: [112, 55, 12], armR: [14, 30, 22], look: 24, bow: -4 },
  holdL: { type: 'scroll', open: false },
  handL: 'hold',
  holdR: { type: 'sword', down: true },
  hair: 'short',
  face: { type: 'portrait', doubleChin: 0.6, jowls: 0.5, cheeks: 0.5, noseHook: 0.25, brow: 1.3, jawW: 1.08 },
  seed: 17,
};

/**
 * Three marbles of the Summer Garden, for the side-by-sides against their photographs: Flora (a short gown, a
 * bunch of cloth at the hip, flowers in both hands, a wreath), Saturn devouring his child (an old bearded giant,
 * a mantle round his hips, the child carried across his chest), a bust of Apollo (laurel, long curls, a mantle
 * over the shoulder).
 */
export const FLORA = {
  h: 1.95,
  female: true,
  robe: { kind: 'short', hem: 0.2, deep: 1.25, bare: 'R' },
  mantle: { wrap: 'swag', over: 'R', hem: 0.36, vol: 1.15, cascade: false },
  hair: 'curls',
  headdress: 'wreath',
  face: 'baroque',
  pose: { base: 'contrapposto', armR: [12, 62, 30], armL: [20, 30, 112], look: 18, bow: 4 },
  holdR: 'flowers',
  holdL: 'flowers',
  sandals: false,
  seed: 7,
};
export const SATURN = {
  h: 2.05,
  robe: 'none',
  build: 'heroic',
  beard: 'long',
  hair: 'short',
  face: 'old',
  // the mantle round the hips, lower on his right, and its end hanging behind him to the ground
  mantle: { wrap: 'swag', over: 'R', hem: 0.3, vol: 1.2, cling: 0.5 },
  cloak: { style: 'back', to: 0.06 },
  pose: {
    base: 'contrapposto',
    armR: { to: [-0.11, 0.69, 0.15], pole: [-0.8, -0.5, -0.2], hand: 'hold' },
    armL: { to: [0.09, 0.78, 0.17], pole: [0.8, -0.3, 0.1], hand: 'hold' },
    look: -14,
    bow: 24,
  },
  // the child lies across his chest: `rot` turns it about its own feet at `at`, `pose` is its own
  holdR: { type: 'putto', h: 0.42, at: [-0.19, 0.665, 0.13], rot: [0, -50, -62], figure: { build: 'full' }, pose: { armR: [45, 25, 70], armL: [75, 30, 50], legR: [50, 70, 10], legL: [15, 25, 12], look: 20 } },
  seed: 9,
};
export const APOLLO_BUST = { h: 0.85, hair: { style: 'curls', locks: 2 }, headdress: 'wreath', face: 'baroque', drape: true, look: 8 };

export function build(k, env) {
  const g = k.geo(env);
  const M = k.M;
  const ped = 1.1;
  const place = (x, z, fn, w = 0.9, h = ped, rot = 0) => {
    g.push().at(x, 0, z).rotY(rot);
    pedestal(g, M, w, h);
    g.at(0, h, 0);
    fn();
    g.pop();
  };
  const marble = () => g.mat(M.statueMarble);
  const bronze = () => g.mat(M.statueBronze);
  const hi = 'high';

  // ------------------------------------------------------------------------------------------ front row
  place(-16.5, 0, () => {
    marble();
    g.figure({ ...ABUNDANCE, detail: hi });
  });
  // Flora: a peplos with its overfold, flowers held up at the chest, a garland, a wreath of flowers
  place(-13.5, 0, () => {
    marble();
    g.figure({ h: 1.95, female: true, dress: 'peplos', pose: { base: 'holdChest', look: -12, armR: [12, 40, 35] }, holdL: 'flowers', holdR: 'garland', hair: 'locks', headdress: 'wreath', face: 'youth', detail: hi, seed: 7 });
  });
  // Hercules: nude, resting on the club, the lion skin over the forearm, a tree stump by the weight leg
  place(-10.5, 0, () => {
    marble();
    g.figure({ h: 2.0, dress: 'nude', pose: { base: 'contrapposto', armR: [10, 25, 10], armL: [25, 40, 80] }, holdR: 'club', holdL: 'lionskin', support: 'stump', build: 'heroic', beard: 'short', hair: 'curls', face: 'mature', detail: hi, seed: 2 });
  });
  // Apollo: the chlamys of a young god on the left shoulder and arm, the lyre at the hip, long hair, laurel
  place(-7.5, 0, () => {
    marble();
    g.figure({ h: 1.95, dress: 'chlamys', build: 'youth', pose: { base: 'holdHip', look: 15 }, holdL: 'lyre', hair: 'long', headdress: 'wreath', face: 'youth', detail: hi, seed: 4 });
  });
  // Saturn: an old man, the mantle on his hips and over the arm, leaning on a staff, the sickle in the hand
  place(-4.5, 0, () => {
    marble();
    g.figure({ h: 1.92, dress: 'philosopher', build: 'old', pose: { base: 'holdHip', bow: 14, look: -10 }, holdL: 'sickle', holdR: { type: 'staff', h: 1.05 }, beard: 'long', hair: 'balding', face: 'old', detail: hi, seed: 9 });
  });
  // Ceres, a matron: a himation over the chiton, the head veiled, a sheaf in the arm
  place(-1.5, 0, () => {
    marble();
    g.figure({ h: 1.95, female: true, dress: 'himation', mantle: { wrap: 'diagonal', arm: 'L', armTo: 0.36 }, build: 'full', pose: { base: 'holdChest', look: 8 }, holdL: 'sheaf', holdR: 'sickle', hair: 'roll', headdress: 'veil', face: 'matron', detail: hi, seed: 12 });
  });
  // a general of antiquity: muscle cuirass with pteryges over a tunic, the cloak, a laurel wreath, a baton
  place(1.5, 0, () => {
    bronze();
    g.figure({ h: 2.0, dress: 'cuirass', cloak: { style: 'back', to: 0.24 }, pose: { base: 'contrapposto', armR: [70, 35, 25], armL: [14, 60, 40] }, holdR: 'scroll', holdL: 'sword', hair: 'short', headdress: 'wreath', face: 'mature', detail: hi, seed: 8 });
  });
  // a man of the 18th century: full-skirted coat with big cuffs, breeches, a wig with a queue, a scroll
  place(4.5, 0, () => {
    bronze();
    g.figure({ h: 1.95, dress: 'justaucorps', build: 'stout', pose: { base: 'contrapposto', armR: [35, 30, 70], armL: [12, 70, 25] }, holdR: 'scroll', hair: 'queue', face: 'mature', detail: hi, seed: 14 });
  });
  // an empress in a robe of state: the ermine mantle and cape, the ribbon and the star, the sceptre, a wreath
  place(7.5, 0, () => {
    bronze();
    g.figure({ h: 2.0, female: true, dress: 'ermine', robe: { kind: 'long', deep: 1.2 }, build: 'full', sash: 'R', star: true, pose: { base: 'stand', armR: [35, 30, 55], armL: [14, 60, 30], look: -8 }, holdR: 'sceptre', holdL: 'wreath', hair: 'roll', headdress: 'crown', face: { type: 'portrait', doubleChin: 0.6, noseHook: 0.2 }, detail: hi, seed: 15 });
  });
  // a poet: frock coat, curls and side whiskers, the right arm thrown out
  place(10.5, 0, () => {
    bronze();
    g.figure({ h: 1.95, dress: 'frock', build: 'slender', pose: { base: 'contrapposto', armR: [75, 60, 20], armL: [10, 70, 25], look: -18, bow: -6 }, handR: 'open', hair: 'curls', beard: 'sideburns', face: { type: 'portrait', noseProj: 1.1, lips: 1.2 }, detail: hi, seed: 16 });
  });
  // a field marshal of 1812 (after Orlovsky's Kutuzov by the Kazan Cathedral): the uniform with epaulettes, a
  // cloak wound round the body over the left shoulder, the baton pointing in the raised left hand, the sword
  // lowered in the right
  place(13.5, 0, () => {
    bronze();
    g.figure({ ...MARSHAL, detail: hi });
  });
  // a putto
  place(16.5, 0, () => {
    marble();
    g.figure({ h: 1.0, child: true, dress: 'nude', pose: { base: 'contrapposto', armR: [80, 40, 40], armL: [20, 60, 30] }, holdR: 'wreath', hair: 'curls', detail: hi, seed: 18 });
  }, 0.7, 1.3);
  // three marbles of the Summer Garden (compared with their photographs)
  place(19.5, 0, () => {
    marble();
    g.figure({ ...FLORA, detail: hi });
  });
  place(22.5, 0, () => {
    marble();
    g.figure({ ...SATURN, detail: hi });
  });
  place(25.5, 0, () => {
    marble();
    g.bust({ ...APOLLO_BUST, detail: hi });
  }, 0.6, 1.5);

  // ------------------------------------------------------------------------------------------- back row
  place(-16.5, -4.5, () => {
    marble();
    g.figure({ ...ABUNDANCE, detail: 'medium' });
  });
  place(-13.5, -4.5, () => {
    marble();
    g.figure({ ...ABUNDANCE });
  });
  // a seated muse on a rock with an open book (the feet of a seated kit figure hang 0.205 h above its origin:
  // a model sinks it by that much, so that they stand on the plinth)
  place(-10.5, -4.5, () => {
    marble();
    g.at(0, -0.205 * 1.9, 0);
    g.figure({ h: 1.9, female: true, dress: 'wet', pose: { base: 'seated', armR: [30, 30, 75], armL: [28, 18, 62], bow: 14 }, seat: 'rock', holdL: { type: 'book', open: true }, hair: 'locks', headdress: 'diadem', detail: hi, seed: 5 });
  }, 1.1);
  // a seated man in a fur-trimmed coat (bronze; the kind of the Krylov monument)
  place(-7.5, -4.5, () => {
    bronze();
    g.at(0, -0.205 * 1.95, 0);
    g.figure({ h: 1.95, robe: 'coat', fur: true, build: 'stout', pose: { base: 'seated', armR: [35, 20, 75], armL: [30, 25, 70], look: 10, bow: 6 }, seat: true, holdR: { type: 'book', open: true }, hair: 'short', face: 'old', detail: hi, seed: 6 });
  }, 1.1);
  // Venus: the mantle slipped to the hips
  place(-4.5, -4.5, () => {
    marble();
    g.figure({ h: 1.9, female: true, dress: 'hipMantle', build: 'slender', pose: { base: 'handOnBreast', look: -14 }, hair: 'bun', detail: hi, seed: 21 });
  });
  // a senator in a toga, a scroll in the hand
  place(-1.5, -4.5, () => {
    marble();
    g.figure({ h: 1.95, dress: 'toga', pose: { base: 'holdHip', armR: [30, 30, 60] }, holdL: 'scroll', hair: 'short', face: 'old', detail: hi, seed: 22 });
  });
  // a priest in a cassock, a cross in the hand (bronze)
  place(1.5, -4.5, () => {
    bronze();
    g.figure({ h: 1.95, dress: 'cassock', pose: { base: 'blessing' }, holdL: 'book', hair: 'long', beard: 'full', face: 'old', detail: hi, seed: 23 });
  });
  // a warrior: tunic, cloak, helmet, spear and shield (bronze)
  place(4.5, -4.5, () => {
    bronze();
    g.figure({ h: 2.0, robe: 'short', cloak: true, helmet: true, pose: 'striding', holdR: 'spear', holdL: 'shield', detail: hi, seed: 8 });
  });
  // busts
  place(7.5, -4.5, () => {
    marble();
    g.bust({ h: 0.75, beard: 'long', hair: 'curls', drape: true, detail: hi });
  }, 0.6, 1.4);
  place(9.5, -4.5, () => {
    marble();
    g.bust({ h: 0.72, female: true, hair: 'bun', headdress: 'diadem', drape: true, detail: hi, look: -15 });
  }, 0.6, 1.4);

  // ------------------------- the attribute row: every attribute and headdress of the kit, two to a figure
  const held = [
    ['cross', 'book', 'veil'], ['staff', 'scroll', null], ['spear', 'shield', 'helmet'], ['banner', 'sword', 'helmet'], ['trident', 'urn', 'crown'],
    ['club', 'lionskin', null], ['torch', 'wreath', 'wreath'], ['trumpet', 'palm', 'wreath'], ['flowers', 'garland', 'wreath'], ['sickle', 'sheaf', 'wreath'],
    ['sceptre', 'globe', 'crown'], ['mirror', 'serpent', 'diadem'], ['scales', 'sword', 'diadem'], ['lyre', 'branch', 'wreath'], ['mask', 'scroll', 'cap'],
    ['jug', 'vessel', 'diadem'], ['amphora', 'cornucopia', 'feathers'], ['owl', 'spear', 'helmet'], ['eagle', 'sceptre', 'wreath'],
  ];
  held.forEach(([r, l, hd], i) => {
    place(-18 + i * 2, -9, () => {
      marble();
      const tall = r === 'cross' || r === 'staff' || r === 'spear' || r === 'banner' || r === 'trident';
      g.figure({ h: 1.9, female: i % 2 === 1, dress: i % 3 ? 'chiton' : 'tunic', pose: { base: 'stand', armR: tall ? [35, 30, 50] : [32, 35, 75], armL: [30, 35, 70], legL: [8, 14, 5] }, holdR: r, holdL: l, headdress: hd, helmet: hd === 'helmet', detail: hi, seed: 40 + i });
    }, 0.8);
  });

  // ------------------------------------------- heads close up: colossal busts, one per face type
  const heads = [
    { female: true, hair: 'bun', face: 'classical' },
    { female: true, hair: 'topknot', face: 'baroque' },
    { hair: 'curls', face: 'youth' },
    { hair: 'short', face: 'mature', beard: 'short' },
    { hair: 'balding', face: 'old', beard: 'long' },
    { female: true, hair: 'roll', face: 'matron' },
    { child: true },
    { hair: 'wig', face: { type: 'portrait', noseHook: 0.5, chin: 1.2, cleft: 1 } },
  ];
  heads.forEach((o, i) => {
    place(-10.5 + i * 3, 7, () => {
      marble();
      g.bust({ h: 3, detail: hi, ...o });
    }, 1.5, 1.0);
  });
  // ground
  g.mat(M.limestone);
  g.box({ w: 44, d: 28, h: 0.02, y: -0.02, z: -1 });
  return g;
}
