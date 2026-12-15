export const meta = { id: 'mosque', name: 'Соборная мечеть', replaces: [28712430], at: { e: 453.3, n: 1798.9 }, facing: 163, ground: 'curb', radius: 40, height: 49 };
export function build(k, env) { const g = k.geo(env); g.box({ w: 4, h: 4, d: 4 }); return g; }
