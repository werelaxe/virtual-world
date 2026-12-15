export const meta = {
  id: 'winter-palace',
  name: 'Зимний дворец',
  replaces: [-69424],
  at: { lat: 59.94044, lon: 30.31388 },
  facing: 144,
  ground: 'curb',
  radius: 150,
  height: 38,
};
export function build(k, env) {
  const g = k.geo(env);
  g.mat(k.M.plaster('#9CC4B4'));
  g.box({ w: 10, h: 10, d: 10 });
  return g;
}
