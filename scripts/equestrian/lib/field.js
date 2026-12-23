/** The clay of a group with its parts melted in, as a field: what every worker of a cast builds for itself. */
import { Clay } from './clay.js';
import { bench, partsOf, treeOf, soupOf } from './soup.js';

/** Model a group and dress it: `{ mod, C, state, parts }`; the parts `{ k, tree }` lie in shared memory. */
export async function dressed(group, params = {}, fine) {
  const mod = await import(new URL(`../groups/${group}.js`, import.meta.url)), C = new Clay(), state = mod.model(C, params), g = bench(fine || mod.cast.edge || 0.012);
  if (mod.trim) mod.trim(g, state, params);
  const parts = partsOf(g).map(({ k, T }) => ({ k, tree: treeOf(T) }));
  return { mod, C, state, parts };
}

/** Entry of the pool (scripts/horse-tamers/lib/pool.js): `{ group, params, parts }`. */
export async function field({ group, params, parts }) {
  const mod = await import(new URL(`../groups/${group}.js`, import.meta.url)), C = new Clay();
  mod.model(C, params || {});
  for (const p of parts) C.add(soupOf(p.tree), p.k);
  if (mod.finish) mod.finish(C);
  return C.field();
}
