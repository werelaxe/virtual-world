export const meta = {
  id: 'general-staff',
  name: 'Главный штаб',
  replaces: [-1453436, 309796655, -1453435, 102253360, 100016301, 102048766],
  at: { lat: 59.93807, lon: 30.31729 },
  facing: 324,
  ground: 'curb',
  radius: 300,
  height: 36,
};
export function build(k, env) {
  const g = k.geo(env);
  g.mat(k.M.plaster('#E8D08C'));
  g.box({ w: 10, h: 10, d: 10 });
  return g;
}
