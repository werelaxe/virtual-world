/** Ограда дачи Безбородко: the eastern gate and fourteen of the twenty-nine lions. Everything about it is in beasts/lionFence.js. */
import { sculptFiles } from '../../../world/landmark/sculpt.js';
import * as fence from './beasts/lionFence.js';

export const meta = fence.metaOf('bezborodko-lions-east', true);
export const sculpts = (q) => sculptFiles('fence-lion', q, (name) => new URL(`./beasts/${name}.vws`, import.meta.url));
export const build = (k, env) => fence.build(k, env, true);
export const collision = (c) => fence.collision(c, true);
