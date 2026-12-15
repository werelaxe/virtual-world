export const meta = {
  id: 'admiralty',
  name: 'Адмиралтейство',
  replaces: [-2612859],
  at: { lat: 59.9375, lon: 30.3086 },
  facing: 143,
  ground: 'curb',
  radius: 240,
  height: 72,
};
export function build(k, env) {
  const g = k.geo(env);
  g.box({ w: 10, h: 10, d: 10 });
  return g;
}
