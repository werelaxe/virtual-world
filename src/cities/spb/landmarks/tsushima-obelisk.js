/**
 * Памятник морякам броненосца «Император Александр III» (the Tsushima obelisk, 1908) in the garden of the
 * Nikolsky cathedral (dossier docs/style/landmarks.md §3.20, "Around"): a grey granite needle ≈ 9 m with a bronze
 * eagle on top [E for the form beyond the dossier's words]. Position: the mapped memorial node (59.92268,
 * 30.29878 [M]).
 *
 * Local frame: origin = the node on the garden path, +z = azimuth 245.6° (the cathedral grid).
 */

export const meta = {
  id: 'tsushima-obelisk',
  name: 'Памятник морякам броненосца «Император Александр III»',
  replaces: [],
  at: { e: -947.25, n: -1819.56 },
  facing: 245.6,
  ground: 'curb',
  radius: 4,
  height: 9.2,
  clear: [{ r: 2.2, props: ['memorial'], barriers: false }],
  flood: { color: '#FFE6C8', strength: 1.0 },
  studio: { detail: [0, 6, 0, 6, 30, 10] },
};

export function build(k, env) {
  const g = k.geo(env);
  const M = k.M;
  // a 9 m needle: beyond 600 m (mid) it is drawn as the far silhouette
  const lo = !g.near;
  g.flood(0.9);
  // a stepped base, a die with bronze plaques, a moulded cap, the needle
  g.mat(M.graniteGreyRough);
  g.box({ w: 2.6, d: 2.6, h: 0.3, open: 'b' });
  g.box({ w: 2.0, d: 2.0, h: 0.3, y: 0.3, open: 'b' });
  g.mat(M.graniteGrey);
  g.box({ w: 1.45, d: 1.45, h: 1.7, y: 0.6, open: 'b' });
  if (!lo) {
    g.lathe({ profile: [[0.82 * Math.SQRT2, 2.3], [0.86 * Math.SQRT2, 2.42], [0.78 * Math.SQRT2, 2.52], [0.62 * Math.SQRT2, 2.56]], sides: 4, start: 45 });
  }
  g.lathe({ profile: [[0.56 * Math.SQRT2, 2.5], [0.26 * Math.SQRT2, 8.15], [0.17 * Math.SQRT2, 8.26]], sides: 4, start: 45, capTop: true });
  g.mat(M.bronze).flood(1.2);
  // a bronze slab under its claws
  g.box({ w: 0.42, h: 0.06, d: 0.42, y: 8.25 });
  g.push().at(0, 8.31, 0);
  if (lo) g.box({ w: 0.8, h: 0.6, d: 0.2 });
  else g.eagle({ h: 0.8, heads: 1, spread: 1, detail: 'medium' });
  g.pop();
  if (!lo) {
    // bronze plaques with the names of the fallen on the four faces of the die, an anchor on the front
    for (let s = 0; s < 4; s++) {
      g.push().rotY(s * 90);
      g.box({ w: 0.95, h: 1.1, d: 0.04, y: 0.9, z: 0.745 });
      g.pop();
    }
    g.push().at(0, 1.45, 0.78);
    g.box({ w: 0.06, h: 0.6, d: 0.04 });
    g.box({ w: 0.36, h: 0.05, d: 0.04, y: 0.5 });
    g.push().at(0, 0.02, 0).rotX(90);
    g.torus({ R: 0.18, r: 0.025, half: true, segments: 10, tube: 3 });
    g.pop();
    g.pop();
  }
  return g;
}

/** The base and the die block the way; the needle is too high to matter. */
export function collision(c) {
  c.box({ x: 0, z: 0, w: 2.6, d: 2.6, deg: 0, y0: 0, y1: 0.3, top: true });
  c.box({ x: 0, z: 0, w: 2.0, d: 2.0, deg: 0, y0: 0, y1: 0.6, top: true });
  c.box({ x: 0, z: 0, w: 1.45, d: 1.45, deg: 0, y0: 0, y1: 8.4, top: false });
}
