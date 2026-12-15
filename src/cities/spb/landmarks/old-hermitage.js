export const meta = {
  id: 'old-hermitage',
  name: 'Большой (Старый) Эрмитаж',
  replaces: [-270634],
  at: { lat: 59.9421, lon: 30.3163 },
  facing: 324,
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
