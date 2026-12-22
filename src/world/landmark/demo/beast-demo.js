/**
 * `beast-demo`: a studio-only gallery of the carved beasts (`npm run lm -- beast-demo`). Not part of any city
 * (registry.js lists it as a demo). Read it as a catalogue of `lion`, `griffin`, `sphinx` and `eagle` calls.
 *
 * Front row, left to right (x -15 .. 15, on pedestals 1.2 m high): a seated lion with an open mouth (white, the
 * kind of Lion Bridge), a watch lion with a paw on a ball (bronze), a lying lion with crossed paws (marble), a
 * winged lion with gilded wings, an Egyptian sphinx with the double crown (granite), an Empire sphinx (cast
 * iron, gilded headdress), an eagle on a globe, a double eagle. Back row: the seated lion at the medium and the
 * low detail, a lioness, a short-maned lion, a guardian lion with curls, the Egyptian sphinx at the medium detail,
 * a relief double eagle, an eagle in a wreath and a fence eagle 0.26 m high.
 */

export const meta = {
  id: 'beast-demo',
  name: 'Скульптура: каталог зверей',
  at: { e: 0, n: 0 },
  facing: 180,
  radius: 30,
  height: 8,
  studio: { detail: [-15, 2.6, 0, 5.5, 25, 6] },
};

/** A pedestal: plinth, die and cornice. */
function pedestal(g, M, w, d, h) {
  g.mat(M.granitePink);
  g.box({ w: w + 0.2, d: d + 0.2, h: 0.2 });
  g.box({ w, d, h: h - 0.35, y: 0.2 });
  g.box({ w: w + 0.16, d: d + 0.16, h: 0.15, y: h - 0.15 });
}

export function build(k, env) {
  const g = k.geo(env);
  const M = k.M;
  const place = (x, z, fn, w = 1.1, d = 2.2, h = 1.2, rot = 0) => {
    g.push().at(x, 0, z).rotY(rot);
    pedestal(g, M, w, d, h);
    g.at(0, h, 0);
    fn();
    g.pop();
  };
  const white = k.mat(k.KIND.flat, '#E8E6E0');
  // a seated lion, mouth open: the kind of Lion Bridge
  place(-15, 0, () => {
    g.mat(white);
    g.lion({ h: 1.45, pose: 'sit', detail: 'high', open: 16, seed: 3 });
  });
  // a watch lion with a paw on a ball (bronze)
  place(-11, 0, () => {
    g.mat(M.statueBronze);
    g.lion({ h: 1.2, pose: 'stand', ball: true, detail: 'high', turn: 25, open: 8, seed: 5 });
  }, 1.1, 2.6);
  // a lying lion, paws crossed (marble)
  place(-7, 0, () => {
    g.mat(M.statueMarble);
    g.lion({ h: 1.2, pose: 'lie', paws: 'crossed', detail: 'high', turn: -20, seed: 9 });
  }, 1.1, 2.6);
  // a winged lion
  place(-3, 0, () => {
    g.mat(k.mat(k.KIND.bronze, '#3A4238'));
    if (g.griffin) g.griffin({ h: 1.3, wingMat: M.gold, detail: 'high' });
  });
  // sphinxes
  place(1.5, 0, () => {
    g.mat(k.mat(k.KIND.polished, '#A9766C'));
    if (g.sphinx) g.sphinx({ l: 2.6, crown: true, detail: 'high' });
  }, 1.2, 3.0);
  place(5.5, 0, () => {
    g.mat(k.mat(k.KIND.bronze, '#3E4A40'));
    if (g.sphinx) g.sphinx({ l: 2.6, style: 'empire', dress: M.gold, detail: 'high' });
  }, 1.2, 3.0);
  // eagles
  place(9.5, 0, () => {
    g.mat(M.statueBronze);
    if (g.eagle) g.eagle({ h: 1.4, heads: 1, spread: 1, detail: 'high', on: 'globe' });
  }, 1.1, 1.1, 1.6);
  place(13, 0, () => {
    g.mat(M.gold);
    if (g.eagle) g.eagle({ h: 1.4, heads: 2, crown: true, spread: 1, detail: 'high' });
  }, 1.1, 1.1, 1.6);
  // back row: the seated lion at the medium and the low detail, a lioness, small things
  place(-15, -5, () => {
    g.mat(white);
    g.lion({ h: 1.45, pose: 'sit', detail: 'medium', open: 16, seed: 3 });
  });
  place(-11, -5, () => {
    g.mat(white);
    g.lion({ h: 1.45, pose: 'sit', detail: 'low', open: 16, seed: 3 });
  });
  place(-7, -5, () => {
    g.mat(M.statueBronze);
    g.lion({ h: 1.2, pose: 'sit', mane: false, detail: 'high' });
  });
  place(-3, -5, () => {
    g.mat(M.statueMarble);
    g.lion({ h: 1.2, pose: 'stand', mane: 'short', detail: 'medium' });
  }, 1.1, 2.6);
  // a guardian lion of the Chinese kind: curls for a mane, a broad archaic face, a paw on a ball
  place(1.5, -5, () => {
    g.mat(k.mat(k.KIND.stone, '#8E8E88'));
    g.lion({ h: 1.2, pose: 'sit', mane: 'curls', face: 'archaic', ball: true, detail: 'high', open: 10 });
  }, 1.3, 1.9);
  // the Egyptian sphinx at the medium detail, small eagles: a relief for a gable, a fence eagle, an eagle in a wreath
  place(5.5, -5, () => {
    g.mat(k.mat(k.KIND.polished, '#A9766C'));
    if (g.sphinx) g.sphinx({ l: 2.6, crown: true, beard: 'broken' });
  }, 1.2, 3.0);
  place(9.5, -5, () => {
    g.mat(M.gold);
    if (g.eagle) g.eagle({ h: 1.2, heads: 2, crown: true, relief: true, detail: 'medium' });
  }, 1.1, 1.1, 1.6);
  place(13, -5, () => {
    g.mat(M.gold);
    if (g.eagle) {
      g.eagle({ h: 0.8, heads: 1, on: 'wreath' });
      g.push().at(0.45, 0, 0.3);
      g.eagle({ h: 0.26, heads: 2, crown: true });
      g.pop();
    }
  }, 1.1, 1.1, 1.6);
  // ground
  g.mat(M.limestone);
  g.box({ w: 40, d: 16, h: 0.02, y: -0.02, z: -2 });
  return g;
}
