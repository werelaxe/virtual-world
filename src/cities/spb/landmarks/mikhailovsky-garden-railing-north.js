/** Ограда Михайловского сада у Спаса на Крови: the gate and the run north of it. Everything about it is in savior-on-blood/fence.js. */
import * as fence from './savior-on-blood/fence.js';

export const meta = fence.metaOf('mikhailovsky-garden-railing-north', true);
export const build = (k, env) => fence.build(k, env, true);
export const collision = (c) => fence.collision(c, true);
