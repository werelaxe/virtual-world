/**
 * The birds of the city (system `birds`). See src/sim/birds/ for the parts.
 */
import { BirdRenderer } from './birds/render.js';
import { Lineup } from './birds/lineup.js';
import { LOOK, LOOKS, SP, SPECIES } from './birds/species.js';

let renderer = null;
let lineup = null;

export default {
  id: 'birds',
  deps: ['tiles'],

  async init(ctx) {
    renderer = new BirdRenderer(ctx);
    lineup = new Lineup();
    ctx.world.birds = {
      LOOK,
      LOOKS,
      SP,
      SPECIES,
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
