/**
 * The people of Moscow by place (docs/style-msk/life.md 6, all numbers [E] there): which row of the table a named street belongs
 * to, the rows that differ from the shared ones, the squares, the musicians. Key `people` of the city module (../index.js says
 * what the shared code asks).
 */
import { normName } from '../names.js';
import { inGardenRing, inThirdRing, isMain, tierOf } from './streets.js';

const names = (list) => new Set(list.split(',').map(normName));

/** Pedestrian streets that share one row (life.md 6.2). */
const WALKS = names('улица Кузнецкий Мост,Столешников переулок,Камергерский переулок,улица Арбат,Климентовский переулок');
/** The busy old streets. */
const BUSY = names('улица Маросейка,улица Покровка,Мясницкая улица,Пятницкая улица');
/** Evening places: the Patriarch's Ponds (the lanes round them), Большая Никитская, Рочдельская. */
const EVENING = names('Большой Патриарший переулок,Малый Патриарший переулок,Спиридоньевский переулок,Большая Никитская улица,Рочдельская улица');
/** Embankments people come to walk on [which: E]. */
const EMBANKMENTS = names('Крымская набережная,Пушкинская набережная,Фрунзенская набережная');
/** Where Tverskaya crosses Пушкинская площадь, metres north of the origin: below it is the busier half. */
const PUSHKIN_N = 1230;

/**
 * The zone of a street, a key of `ZONE` (src/sim/people/demand.js), or '' where the class decides.
 * @param {string} name street name @param {string} cls class
 * @param {number} x world x of the edge's middle @param {number} z world z (= -north)
 */
function zoneOf(name, cls, x, z) {
  const n = -z;
  const s = normName(name);
  if (inThirdRing(x, n)) {
    if (EVENING.has(s)) return 'NIGHT';
    if (EMBANKMENTS.has(s)) return 'NEVA';
    if (inGardenRing(x, n)) {
      if (isMain(s)) return n < PUSHKIN_N ? 'N1' : 'N2';
      if (s === 'никольская улица') return 'P';
      if (WALKS.has(s)) return 'P2';
      if (BUSY.has(s)) return 'N2';
    }
  }
  const t = tierOf(name, cls, x, n);
  return t === 'R' ? 'N3' : t === 'A' ? 'A' : t === 'E' ? 'E' : '';
}

const MONTHS = [0.75, 0.6, 0.65, 0.8, 1, 1, 0.9, 0.9, 1, 0.8, 0.65, 0.95];

/** Musicians on Арбат, Никольская and Кузнецкий Мост (life.md 6.5); the points lie on the axes of these streets in the extract. */
const music = [
  { id: 'arbat', at: [-1739, -443], find: 8, acts: 'gsa', crowd: [5, 14] },
  { id: 'arbat-east', at: [-1281, -179], find: 8, acts: 'vg', crowd: [4, 10] },
  { id: 'nikolskaya', at: [290, 605], find: 8, acts: 'sv', crowd: [4, 12] },
  { id: 'kuznetsky', at: [-52, 868], find: 8, acts: 'ga', crowd: [3, 8] },
];

export default {
  zoneOf,
  // per 100 m of one pavement (P, P2: of the whole street) at 02-06, 06-08, 08-10, 10-13, 13-17, 17-20, 20-23, 23-02
  table: {
    P: [6, 10, 40, 90, 130, 150, 140, 50],
    P2: [4, 6, 25, 55, 90, 110, 100, 40],
    N1: [4, 10, 45, 55, 70, 90, 70, 28],
    N2: [3, 8, 30, 30, 38, 55, 50, 25],
    N3: [1, 6, 20, 18, 20, 28, 18, 6],
    // Fridays and Saturdays, 1.6 times the row of the table (`weeknight` brings the other days back to it)
    NIGHT: [9.6, 4.8, 16, 22.4, 32, 64, 96, 72],
    C: [0.4, 2, 8, 6, 7, 10, 7, 2],
    // main streets: what is counted at the door of a metro in the centre without its factor of 2.5
    B: [0.8, 8, 24, 12, 14, 28, 14, 5],
    // the alleys of the boulevards: the gardens of the centre are these
    GARDEN: [1, 3, 8, 12, 18, 28, 25, 6],
    NEVA: [0.5, 3, 4, 10, 20, 35, 35, 8],
    E: [0.2, 4, 7, 3, 4, 8, 5, 0.7],
  },
  weeknight: 1 / 1.6,
  // life.md 2.2: one row for all who walk (the shared code measures the residents against 0.9)
  months: { tourists: MONTHS, residents: MONTHS.map((m) => 0.9 * m) },
  // people per 1 000 m² at the peak. Арбат is mapped as an area: the 110 on 100 m of it (table, P2) over its width of about 15 m
  squares: { арбат: 70, 'красная площадь': 15, 'манежная площадь': 12, 'проезд воскресенские ворота': 60 },
  sites: { music },
};
