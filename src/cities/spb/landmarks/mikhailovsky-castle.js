export const meta = {
  id: 'mikhailovsky-castle',
  name: 'Михайловский замок',
  replaces: [-238571],
  at: { lat: 59.94038, lon: 30.33760 },
  facing: 161,
  ground: 'curb',
  radius: 90,
  height: 64,
};
export function build(k, env) {
  const g = k.geo(env);
  g.box({ w: 10, h: 10, d: 10 });
  return g;
}
