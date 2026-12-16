/**
 * Улица Зодчего Росси (Carlo Rossi, 1828–1834). Dossier: docs/style/landmarks.md §4.3 (row `rossi-street`).
 */
export const meta = {
  id: 'rossi-street',
  name: 'Улица Зодчего Росси',
  replaces: [-8222552, -6749936, 134868630],
  at: { e: 1101.15, n: -975.13 },
  facing: 283.1,
  ground: 'curb',
  radius: 200,
  height: 24,
};

export function build(k, env) {
  const g = k.geo(env);
  g.box({ w: 1, h: 1, d: 1 });
  return g;
}
