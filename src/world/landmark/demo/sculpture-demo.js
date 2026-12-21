/**
 * `sculpture-demo`: a studio-only gallery of the sculpted figure (`npm run lm -- sculpture-demo`). Not part of
 * any city (registry.js lists it as a demo). Read it as a catalogue of `figure` and `bust` calls.
 *
 * Front row, left to right (x -15 .. 15, on pedestals): an allegory with a horn of plenty (white marble, the
 * detail level of the Summer Garden statues), Flora with flowers and a garland, Hercules with his club and the
 * lion skin, a half-draped Apollo with a lyre, an old bearded god with a sickle, a seated muse, a seated man in a
 * fur-trimmed coat (bronze), a warrior with helmet, spear and shield (bronze), two busts. Back row: the same
 * allegory at the medium and the low (attic) detail.
 */

export const meta = {
  id: 'sculpture-demo',
  name: 'Скульптура: каталог фигур',
  at: { e: 0, n: 0 },
  facing: 180,
  radius: 30,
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

  // the allegory: horn of plenty in the crook of the left arm, the right hand at the breast, feathers in the hair
  place(-15, 0, () => {
    marble();
    g.figure({ h: 1.95, female: true, robe: 'long', mantle: 'L', pose: 'allegory', holdL: 'cornucopia', headdress: 'feathers', detail: 'high', seed: 3 });
  });
  // Flora: flowers held up at the chest, a garland from the right hand, a wreath of flowers
  place(-11.5, 0, () => {
    marble();
    g.figure({ h: 1.95, female: true, robe: 'long', mantle: { over: 'R', hem: 0.4 }, pose: { base: 'holdChest', look: -12, armR: [12, 40, 35] }, holdL: 'flowers', holdR: 'garland', hair: 'locks', headdress: 'wreath', detail: 'high', seed: 7 });
  });
  // Hercules: nude, resting on the club, the lion skin over the forearm, a tree stump by the weight leg
  place(-8, 0, () => {
    marble();
    g.figure({ h: 2.0, robe: 'none', pose: { base: 'contrapposto', armR: [10, 25, 10], armL: [25, 40, 80] }, holdR: 'club', holdL: 'lionskin', support: 'stump', build: 'heroic', beard: 'short', hair: 'curls', detail: 'high', seed: 2 });
  });
  // Apollo, half draped: the mantle round the hips and over the left shoulder, the lyre at the hip
  place(-4.5, 0, () => {
    marble();
    g.figure({ h: 1.95, robe: 'none', mantle: { over: 'L', hem: 0.36 }, pose: { base: 'holdHip', look: 15 }, holdL: 'lyre', hair: 'long', headdress: 'wreath', detail: 'high', seed: 4 });
  });
  // Saturn: an old bearded god in a long robe and a mantle, the sickle in the hand
  place(-1, 0, () => {
    marble();
    g.figure({ h: 1.95, robe: 'long', mantle: 'R', pose: { base: 'holdHip', bow: 14, look: -10 }, holdL: 'sickle', holdR: { type: 'staff', h: 1.05 }, beard: 'long', hair: 'parted', detail: 'high', seed: 9 });
  });
  // a seated muse on a rock with an open book
  place(2.5, 0, () => {
    marble();
    g.figure({ h: 1.9, female: true, robe: 'long', pose: { base: 'seated', armR: [30, 30, 75], armL: [28, 18, 62], bow: 14 }, seat: 'rock', holdL: { type: 'book', open: true }, hair: 'locks', headdress: 'diadem', detail: 'high', seed: 5 });
  }, 1.1);
  // a seated man in a fur-trimmed coat (bronze; the kind of the Krylov monument)
  place(6, 0, () => {
    bronze();
    g.figure({ h: 1.95, robe: 'coat', fur: true, pose: { base: 'seated', armR: [35, 20, 75], armL: [30, 25, 70], look: 10, bow: 6 }, seat: true, holdR: { type: 'book', open: true }, hair: 'short', detail: 'high', seed: 6 });
  }, 1.1);
  // a warrior: tunic, cloak, helmet, spear and shield (bronze)
  place(9.5, 0, () => {
    bronze();
    g.figure({ h: 2.0, robe: 'short', cloak: true, helmet: true, pose: 'striding', holdR: 'spear', holdL: 'shield', detail: 'high', seed: 8 });
  });
  // busts
  place(12.5, 0, () => {
    marble();
    g.bust({ h: 0.75, beard: 'long', hair: 'curls', drape: true, detail: 'high' });
  }, 0.6, 1.4);
  place(14.5, 0, () => {
    marble();
    g.bust({ h: 0.72, female: true, hair: 'bun', headdress: 'diadem', drape: true, detail: 'high', look: -15 });
  }, 0.6, 1.4);
  // back row: the allegory at the medium and the low (attic) detail
  place(-15, -4, () => {
    marble();
    g.figure({ h: 1.95, female: true, robe: 'long', mantle: 'L', pose: 'allegory', holdL: 'cornucopia', headdress: 'feathers', detail: 'medium', seed: 3 });
  });
  place(-11.5, -4, () => {
    marble();
    g.figure({ h: 1.95, female: true, robe: 'long', mantle: 'L', pose: 'allegory', holdL: 'cornucopia', headdress: 'feathers', seed: 3 });
  });
  // ground
  g.mat(M.limestone);
  g.box({ w: 36, d: 14, h: 0.02, y: -0.02, z: -2 });
  return g;
}
