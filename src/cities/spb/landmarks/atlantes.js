export const meta = {
  id: 'atlantes',
  name: 'Новый Эрмитаж и атланты',
  replaces: [-1202918],
  at: { lat: 59.94118, lon: 30.31758 },
  facing: 144,
  ground: 'curb',
  radius: 120,
  height: 25,
};
export function build(k, env) {
  const g = k.geo(env);
  g.mat(k.M.plaster('#E5D9B8'));
  k.box(g, { w: 10, h: 10, d: 10 });
  return g;
}
