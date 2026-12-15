/**
 * Порфировая ваза в Летнем саду: a gift of King Charles XIV John of Sweden, 1839; red-pink Swedish porphyry,
 * ≈ 4.85 m with its pedestal [S:W, K]. Dossier: docs/style/landmarks.md §3.16, "Inside".
 *
 * Local frame: origin = the mapped point (59.94191, 30.33672 [M]) by the southern entrance; +z = azimuth 336°
 * (along the main alley, towards the Neva). The vase is round, so only the plinth cares. Proportions [E]: a
 * square granite plinth and pedestal to 1.9 m, the vase to 4.85: a low foot, a wide shallow bowl with a rolled lip.
 */

export const meta = {
  id: 'porphyry-vase',
  name: 'Порфировая ваза',
  replaces: [],
  at: { e: 1168.22, n: 320.6 },
  facing: 336,
  ground: 'curb',
  radius: 4,
  height: 4.85,
  clear: [{ r: 3.2, props: true, barriers: true }],
  flood: { color: '#FFE6C4', strength: 0.9 },
  studio: { detail: [0, 3, 0, 6, 25, 10] },
};

export function build(k, env) {
  const g = k.geo(env);
  const K = k.KIND;
  const porphyry = k.mat(K.polished, '#8E4A48');
  const granite = k.mat(K.stone, '#7E7A76');
  g.flood(0.9);
  g.mat(granite);
  g.box({ w: 3.2, h: 0.3, d: 3.2 });
  g.box({ w: 2.5, h: 0.25, d: 2.5, y: 0.3 });
  g.mat(porphyry);
  g.box({ w: 1.8, h: 1.0, d: 1.8, y: 0.55 });
  g.box({ w: 2.1, h: 0.2, d: 2.1, y: 1.55 });
  g.box({ w: 1.9, h: 0.15, d: 1.9, y: 1.75 });
  // the vase: a foot, a stem, a wide bowl with a rolled lip
  const y = 1.9;
  g.lathe({
    profile: !g.near
      ? [[0.6, y], [0.3, y + 0.6], [1.5, y + 2.5], [1.35, y + 2.95], [0, y + 2.9]]
      : [[0.68, y], [0.68, y + 0.14], [0.5, y + 0.22], [0.3, y + 0.42], [0.26, y + 0.7], [0.42, y + 0.84], [0.9, y + 1.2], [1.3, y + 1.75], [1.52, y + 2.35], [1.62, y + 2.6], [1.6, y + 2.82], [1.48, y + 2.95], [1.36, y + 2.88], [1.3, y + 2.7], [0, y + 2.5]],
    segments: g.seg(48, 10, 6),
    crease: 50,
  });
  return g;
}

export function collision(c) {
  c.box({ x: 0, z: 0, w: 3.2, d: 3.2, y0: 0, y1: 0.55 });
  c.cylinder({ x: 0, z: 0, r: 1.3, n: 8, y0: 0.55, y1: 4.85 });
}
