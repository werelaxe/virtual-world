/** Placeholder, replaced by the simulation. */
export class Crowd {
  constructor(ctx, places) {
    this.ctx = ctx;
    this.places = places;
  }
  update() {}
  draw(R) {
    for (const l of R.lods) l.count = 0;
    R.umbrellas.count = 0;
    R.shadows.count = 0;
  }
  stats() {
    return { agents: 0 };
  }
  near() {
    return 0;
  }
  dispose() {}
}
