/**
 * Where the scenes of the street stand in the city this page shows (key `people.sites` of its module, src/cities/index.js; the
 * fields are described where they are filled in: src/cities/spb/sites.js).
 */
import { theCity } from '../../cities/index.js';

/** The sites of the city (empty lists for what it leaves out). */
export function sitesOf() {
  const s = theCity().people.sites;
  return {
    music: s.music || [],
    art: s.art || [],
    stalls: s.stalls || [],
    queues: s.queues || [],
    queueNames: s.queueNames || [],
    gatherings: s.gatherings || [],
    weddings: s.weddings || [],
    steps: s.steps || [],
    ledges: s.ledges || [],
    barkers: s.barkers || [],
    plush: s.plush || [],
    costumes: s.costumes || [],
    doves: s.doves || [],
    lawns: s.lawns || [],
    watch: s.watch || {},
  };
}
