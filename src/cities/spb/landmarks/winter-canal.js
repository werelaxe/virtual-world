export const meta = {
  id: 'winter-canal',
  name: 'Зимняя канавка и Эрмитажный театр',
  replaces: [-1084724, -8092295],
  at: { lat: 59.94262, lon: 30.31695 },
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
