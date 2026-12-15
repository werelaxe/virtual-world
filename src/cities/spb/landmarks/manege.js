export const meta = {
  id: 'manege',
  name: 'Конногвардейский манеж',
  replaces: [-11284410],
  at: { e: -741.97, n: -562.87 },
  facing: 59.04,
  ground: 'curb',
  radius: 80,
  height: 18,
};
export function build(k, env) {
  const g = k.geo(env);
  g.box({ w: 30, h: 13, d: 139 });
  return g;
}
