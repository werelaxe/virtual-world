/**
 * Small ground animals: rats and cats (life.md §7.2, §7.3). Work in progress: renderer and line-up only.
 */
import { AnimalRenderer } from './animals/render.js';
import { Lineup } from './animals/lineup.js';
import { COAT } from './animals/species.js';

let renderer = null;
let lineup = null;

export default {
  id: 'animals',
  deps: ['tiles'],

  async init(ctx) {
    renderer = new AnimalRenderer(ctx, { rat: 16, cat: 14, glint: 48, decal: 96 });
    lineup = new Lineup();
    ctx.world.animals = {
      COAT,
      lineup: (items) => lineup.set(items),
      stats: () => renderer.stats(),
    };
  },

  update(dt, ctx) {
    renderer.begin();
    lineup.write(renderer, dt);
    renderer.commit();
  },

  dispose() {
    if (renderer) renderer.dispose();
    renderer = null;
    lineup = null;
  },
};
