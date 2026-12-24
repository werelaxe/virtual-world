/**
 * Give every head of a wall of Krylov's pedestal a share of the triangles of its own: writes the `regions` of its recipe from where the clay puts the heads.
 *   node scripts/monuments/krylov/regions.mjs front|right|back|left [...]
 * Before, a head had what its part of the surface earned beside three thousand leaves, two or three hundred triangles: a cone with two dents.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { HEADS } from '../lib/fauna.js';

/** Triangles of a head (near, lite, mid) that is 0.36 m long, and half its box as a share of its length. */
const WANT = { lion: [3600, 1300, 90, 0.78], ox: [3000, 1050, 70, 0.62], donkey: [2400, 850, 60, 0.6], bear: [2600, 900, 60, 0.6], sheep: [2200, 800, 50, 0.56], canine: [1700, 600, 45, 0.55], monkey: [1100, 400, 20, 0.55], boar: [1900, 700, 45, 0.6], cello: [1100, 400, 25, 0.36] };
const DIR = new URL('../../../src/cities/spb/landmarks/krylov-monument/sculpts/', import.meta.url), f3 = (v) => +v.toFixed(3);
for (const side of process.argv.slice(2)) {
  HEADS.length = 0;
  (await import(`./${side}.js`)).build();
  const file = new URL(`krylov-${side}.sculpt.json`, DIR), R = JSON.parse(readFileSync(file, 'utf8')), n = {};
  const keep = (R.regions || []).filter((r) => !r.name.startsWith('head-') && !r.name.endsWith('-face'));
  const heads = HEADS.filter((h) => WANT[h.kind]).map(({ kind, p, s }) => {
    const [near, lite, mid, half] = WANT[kind], k = Math.min(1.1, Math.max(0.35, (s / 0.36) ** 1.2)), q = half * s; n[kind] = (n[kind] || 0) + 1;
    return { name: `head-${kind}-${n[kind]}`, box: [...p.map((v) => f3(v - q)), ...p.map((v) => f3(v + q))], tris: { near: Math.round(near * k), lite: Math.round(lite * k), mid: Math.round(mid * k) } };
  });
  R.regions = [...keep, ...heads];
  const rows = JSON.stringify(R, null, 2).replace(/\{\s+"name": "([^"]+)",\s+"box": \[([^\]]+)\],\s+"tris": \{([^}]+)\}\s+\}/g, (_, a, b, c) => `{"name": "${a}", "box": [${b.replace(/\s+/g, ' ').trim()}], "tris": {${c.replace(/\s+/g, ' ').trim()}}}`);
  writeFileSync(file, `${rows}\n`);
  console.log(side, heads.map((h) => `${h.name} ${h.tris.near}`).join(', '), 'sum', heads.reduce((a, h) => a + h.tris.near, 0));
}
