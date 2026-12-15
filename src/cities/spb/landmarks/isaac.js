export const meta = {
  id: 'isaac',
  name: 'Исаакиевский собор',
  replaces: [-3229838],
  at: { lat: 59.93409, lon: 30.30614 },
  facing: 144,
  ground: 'curb',
  radius: 70,
  height: 101.5,
};
export function build(k, env) {
  const g = k.geo(env);
  g.box({ w: 10, h: 10, d: 10 });
  return g;
}
