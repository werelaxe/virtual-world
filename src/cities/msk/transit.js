/**
 * Public transport of Moscow (docs/style-msk/life.md 4): blue buses, nine of ten in the centre electric, white-and-blue trams of
 * two types; no trolleybus since 2020, no lamps of the route on a tram. Read through the city module: `theCity().transit`
 * (../index.js); the bodies are shared (src/sim/transit/catalog.js).
 */
import { LIVERY, COLOURS } from '../../sim/transit/catalog.js';

const BLUE = 0x0181c5;
/** The skirt of the trams is `#0D3C54` in the shade; lit [E]. */
const SKIRT = 0x14587a;

/** Share of each model within its mode; what is not here does not run. */
const FLEET = Object.freeze({ ebus: 0.9, liaz5292: 0.06, liaz6213: 0.04, vityaz: 460, lvenok: 140 });

const isNight = (route) => /^[нН]\d/.test(route.ref || '');

/** Peak headway range, minutes: main lines (м), night lines (н), the rest; trams Т1 and Т2, the rest [E in the document]. */
function headway(route) {
  const ref = route.ref || '';
  if (route.type === 'tram') return /^[ТтT]/.test(ref) ? [6, 8] : [8, 12];
  if (isNight(route)) return [20, 30];
  return /^[мМ]\d/.test(ref) ? [5, 7] : [10, 15];
}

function livery(m) {
  if (m.mode === 'tram') return { livery: LIVERY.TRAM_SKIRT, c1: COLOURS.tramWhite, c2: SKIRT };
  return { livery: m.electric ? LIVERY.RIBBON_E : LIVERY.RIBBON, c1: BLUE, c2: COLOURS.white };
}

export default {
  modes: ['bus', 'tram'],
  share: (m, ref, busy) => (FLEET[m.id] || 0) * (m.id === 'liaz6213' && !busy ? 0.4 : 1),
  livery,
  routeLamps: false,
  // the boards are orange
  whiteBoards: 0,
  electricWhine: true,
  // yellow plates of the regions 77 and 97
  plate: [7, 9, 7],
  slogan: 'Это электробус.',
  // share of the fleet by hour: the wide evening of the city, nothing from 01:30 to 05:00 [E]
  service: [0.35, 0.12, 0, 0, 0, 0.3, 0.7, 0.95, 1, 1, 0.85, 0.8, 0.8, 0.8, 0.8, 0.85, 0.95, 1, 1, 1, 0.9, 0.75, 0.6, 0.45],
  isNight,
  nightService: [1, 1, 1, 1, 1, 0.4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.5],
  headway,
  cap: { road: 60, tram: 14 },
};
