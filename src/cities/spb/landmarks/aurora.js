export const meta = { id: 'aurora', name: 'Крейсер «Аврора»', replaces: [-3272566], at: { e: 1229.0, n: 1824.5 }, facing: 156, ground: -2.6, radius: 70, height: 42 };
export function build(k, env) { const g = k.geo(env); g.box({ w: 4, h: 4, d: 4 }); return g; }
