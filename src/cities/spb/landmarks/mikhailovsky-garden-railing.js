/** Ограда Михайловского сада у Спаса на Крови: the run south of the gate. Everything about it is in savior-on-blood/fence.js. */
import * as fence from './savior-on-blood/fence.js';

export const meta = fence.metaOf('mikhailovsky-garden-railing', false);
export const build = (k, env) => fence.build(k, env, false);
export const collision = (c) => fence.collision(c, false);
