#!/usr/bin/env node
/**
 * The regions of a head for a `.sculpt.json`: boxes round eyes, lips, face and the whole head of a module that exports `FACE = { at, R, s, high, gap }`.
 *   node scripts/monuments/lib/recipe.mjs scripts/monuments/kutuzov.js [near lite mid of the head]
 */
import { resolve } from 'node:path';
import { V, M3 } from '../../horse-tamers/lib/sdf.js';

const { FACE } = await import(resolve(process.argv[2])), out = [];
export const boxOf = ({ at, R, s }, lo, hi) => { const P = []; for (let i = 0; i < 8; i++) P.push(V.add(at, V.mul(M3.apply(R, [0, 1, 2].map((k) => (i >> k & 1 ? hi[k] : lo[k]))), s))); return [...[0, 1, 2].map((k) => Math.min(...P.map((p) => p[k]))), ...[0, 1, 2].map((k) => Math.max(...P.map((p) => p[k])))].map((v) => +v.toFixed(4)); };
for (const F of Array.isArray(FACE) ? FACE : [FACE]) {
  const g = F.gap, e = F.high.eye, m = F.high.mouth;
  for (const [n, a] of [['left-eye', 1], ['right-eye', -1]]) out.push([n, boxOf(F, [Math.min(a * (g - 0.022), a * (g + 0.022)), e - 0.0125, 0.055], [Math.max(a * (g - 0.022), a * (g + 0.022)), e + 0.0145, 0.1])]);
  out.push(['lips', boxOf(F, [-0.029, m - 0.014, 0.07], [0.029, m + 0.013, 0.115])], ['face', boxOf(F, [-0.07, F.high.chin - 0.012, 0.03], [0.07, F.high.brow + 0.03, 0.125])], ['head', boxOf(F, [-0.1, F.high.chin - 0.02, -0.135], [0.1, 0.155, 0.12])]);
}
for (const [name, box] of out) console.log(`    {"name": "${name}", "box": [${box.join(', ')}]},`);
