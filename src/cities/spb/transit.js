/**
 * Public transport of Saint Petersburg: which vehicles run and in which colours, how often (docs/style/life.md 2.3, 4.1-4.5).
 * Read through the city module: `theCity().transit` (../index.js); the bodies are shared (src/sim/transit/catalog.js).
 */
import { LIVERY, COLOURS } from '../../sim/transit/catalog.js';

/** Fleet share of each model within its mode (life.md §4.2 counts). */
const FLEET = Object.freeze({ liaz5292: 5, maz203: 3, liaz4292: 1.2, liaz6213: 1.6, ebus: 0.9, vmz5298: 2.5, trolza5265: 1.9, bkm321: 2.3, vmz6215: 0.43, vityaz: 1.15, bogatyr: 1.41, nevsky: 0.61, lvs86: 1.11, lm99: 0.58, lm2008: 2.15, dostoevsky: 0.42, dovlatov: 0.34 });

/** Lines that run the retro trams (life.md 4.4: 3, 6, 16, 40) and the tourist tram. */
const RETRO_ROUTES = Object.freeze(['3', '6', '16', '40', 'Т1', 'T1']);

/**
 * Livery of a vehicle (life.md 4.1): layout and the two colours as sRGB hex.
 * @param {ModelDef} m
 * @param {number} u uniform [0, 1)
 * @returns {{livery: number, c1: number, c2: number}}
 */
function livery(m, u) {
  if (m.mode === 'bus') {
    if (m.electric) return { livery: LIVERY.EBUS, c1: u < 0.6 ? COLOURS.ebusBlue : COLOURS.ebusGreen, c2: COLOURS.white };
    // turquoise, the roof turquoise or white
    return { livery: LIVERY.BUS, c1: COLOURS.bus, c2: u < 0.7 ? COLOURS.bus : COLOURS.white };
  }
  if (m.mode === 'trolleybus') return { livery: u < 0.5 ? LIVERY.TROLLEY_A : LIVERY.TROLLEY_B, c1: COLOURS.trolley, c2: COLOURS.white };
  if (m.retro) return { livery: LIVERY.RETRO, c1: COLOURS.retroGreen, c2: COLOURS.retroBeige };
  if (m.floor < 0.5) return { livery: LIVERY.TRAM_MODERN, c1: COLOURS.tramWhite, c2: COLOURS.tramRed };
  return u < 0.6 ? { livery: LIVERY.TRAM_OLD, c1: COLOURS.oldRed, c2: COLOURS.cream } : { livery: LIVERY.TRAM_OLD_B, c1: COLOURS.oldWhite, c2: COLOURS.oldRed };
}

/** Weight of a model for a vehicle of route `ref`. `busy`: the route runs on a main street (articulated buses more likely). */
function share(m, ref, busy) {
  const retroRoute = m.mode === 'tram' && RETRO_ROUTES.includes(ref);
  const tourist = retroRoute && /^[ТT]/.test(ref);
  let k = FLEET[m.id] || 0;
  if (m.retro) k = retroRoute ? (tourist ? 10 : 2.2) : 0;
  if (m.id === 'liaz6213' || m.id === 'vmz6215') k *= busy ? 1.6 : 0.4;
  return k;
}

/** Share of the fleet in service by hour 0..23 (life.md §2.3); no service from 01:30 to 05:00. */
const SERVICE_BY_HOUR = Object.freeze([0.3, 0.05, 0, 0, 0, 0.15, 0.6, 0.9, 1, 1, 0.85, 0.8, 0.8, 0.8, 0.8, 0.85, 0.95, 1, 1, 0.95, 0.8, 0.65, 0.5, 0.4]);

/** Peak headway range of one route, minutes (life.md §4.5). */
const PEAK_HEADWAY = Object.freeze({ bus: [6, 10], trolleybus: [5, 8], tram: [6, 10] });

/** Largest combined flow of a corridor, vehicles an hour each way at the peak. */
const CORRIDOR_CAP = Object.freeze({ road: 50, tram: 14 });

export default {
  modes: null,
  share,
  livery,
  routeLamps: true,
  whiteBoards: 0.45,
  plate: [7, 9, 8],
  slogan: '',
  service: SERVICE_BY_HOUR,
  headway: (route) => PEAK_HEADWAY[route.type] || PEAK_HEADWAY.bus,
  cap: CORRIDOR_CAP,
};
