/**
 * The people of Saint Petersburg by place: which zone of docs/style/life.md 6.2 a named street belongs to, the squares the
 * tourists crowd on, the habits of the riders. Key `people` of the city module (../index.js says what the shared code asks).
 */
import sites from './sites.js';

/** Tier A names of street.md 2.1 (Nevsky is handled apart). */
const TIER_A = new Set(
  [
    'Дворцовая площадь',
    'Дворцовый проезд',
    'Адмиралтейский проспект',
    'Большая Морская улица',
    'Малая Морская улица',
    'Большая Конюшенная улица',
    'Михайловская улица',
    'Итальянская улица',
    'площадь Искусств',
    'Инженерная улица',
    'Исаакиевская площадь',
    'Сенатская площадь',
    'площадь Островского',
    'улица Зодчего Росси',
    'Казанская площадь',
    'Миллионная улица',
    'Биржевая площадь',
    'Соляной переулок',
    'Конногвардейский бульвар',
  ].map((s) => s.toLowerCase()),
);
const TIER_P = new Set(['малая садовая улица', 'малая конюшенная улица']);
const NEVA_EMB = new Set(['дворцовая набережная', 'адмиралтейская набережная', 'английская набережная', 'университетская набережная']);
const NIGHT_STREETS = new Set(['улица рубинштейна', 'улица некрасова', 'улица белинского', 'улица жуковского', 'улица ломоносова', 'думская улица']);

/**
 * Stretches by position. World x of the Fontanka crossing (Anichkov Bridge)
 * and of Vosstaniya Square on Nevsky, and the reach of the Griboyedov Canal between Nevsky and the Saviour
 * on the Blood.
 */
const STRETCHES = Object.freeze({
  nevskyFontankaX: 1534,
  nevskyVosstaniyaX: 2492,
  // the Griboyedov embankment between Nevsky (south end) and the Church of the Saviour (north end)
  // (world z = -north: the church stands at z -120, Kazansky Bridge at z 410)
  gribZ: [-175, 420],
});

/** Squares where the tourists of 6.2 crowd (people per 1 000 m2 at the peak). */
const squares = { 'у спаса на крови': 100, 'дворцовая площадь': 15, 'сенатская площадь': 10, 'исаакиевская площадь': 8, 'казанская площадь': 15, 'сенная площадь': 17, 'площадь восстания': 17, 'площадь искусств': 5.5, 'площадь островского': 5.5 };
/**
 * Paved ground for people on foot that the walk data has no square for, added to its squares when the crowd starts (no re-bake of the map):
 * `ring` the outline, planar (e, n); `name` its key in `squares` above.
 * The walk round the Church of the Saviour: the paving of OpenStreetMap (`highway=pedestrian` areas, read off the baked ground of 2026-12 with
 * tools/dump_area.py) from the canal railing south of the church, round the apse between the church's fence and the fence of the Mikhailovsky
 * Garden, to the ticket pavilion on the north side: some 1 550 m². The thickest crowd of the walk along the canal (life.md 6.5): 100 a
 * 1 000 m² at the peak is an estimate.
 */
const squaresMore = [
  {
    id: 'saviour',
    name: 'у спаса на крови',
    ring: [
      [696, 69], [701.9, 70.3], [708.8, 71.4], [721.6, 72.5], [731.9, 72], [741.1, 71.5], [750, 73.1], [758.8, 76.9], [766.5, 82.8], [772.7, 90.4],
      [776.1, 97.5], [777.7, 103.8], [782.2, 105.5], [782.3, 109.8], [781.2, 119.5], [778.2, 128.5], [773.6, 136.3], [770.5, 140.5], [763.6, 143.3],
      [755.3, 148.4], [750, 150], [737.5, 153.6], [740, 166.8], [732, 167.4], [729.1, 152.8], [729.1, 150.1], [729.4, 148.6], [731.7, 146.9],
      [750, 141.7], [751.7, 141.3], [758.3, 137.3], [763.9, 131.8], [768, 125.1], [770.3, 117.6], [770.8, 109.8], [768.7, 100.5], [766.1, 95],
      [761.3, 88.8], [755.1, 84], [750, 81.8], [740.2, 79.5], [731.9, 80], [721.4, 80.5], [711, 79.9], [700.6, 78.2], [697.5, 77.1],
    ],
  },
];
/** Squares known by the landmark standing on them (their outline often has no name): people per 1 000 m². */
const squareLandmarks = { 'alexander-column': 15, 'bronze-horseman': 10, isaac: 8, kazan: 15 };

/**
 * The zone of a street the city names itself, a key of `ZONE` (src/sim/people/demand.js), or '' where the class decides.
 * @param {string} name street name @param {string} cls class
 * @param {number} x world x of the edge's middle @param {number} z world z
 */
function zoneOf(name, cls, x, z) {
  const n = name.toLowerCase();
  if (n === 'невский проспект') return x < STRETCHES.nevskyFontankaX ? 'N1' : x < STRETCHES.nevskyVosstaniyaX ? 'N2' : 'N3';
  if (TIER_P.has(n)) return 'P';
  if (TIER_A.has(n)) return 'A';
  if (NEVA_EMB.has(n)) return 'NEVA';
  if (n.includes('набережная канала грибоедова') && z >= STRETCHES.gribZ[0] && z <= STRETCHES.gribZ[1] && x < STRETCHES.nevskyFontankaX) return 'GRIB';
  if (NIGHT_STREETS.has(n)) return 'NIGHT';
  return '';
}

/** The carriageway of Nevsky, its bridges among it. */
const NEVSKY = /невский проспект|(казанский|аничков|зел[её]ный|народный) мост/i;

export default {
  zoneOf,
  squares,
  squareLandmarks,
  squaresMore,
  sites,
  // nobody rides a bicycle over Nevsky (life.md 6.5: off at the stop line, across on foot)
  walkBikesOver: (name) => NEVSKY.test(name),
  // the cycle lanes of the Fontanka (life.md 6.5)
  cycleStreet: (name) => name.toLowerCase().includes('набережная реки фонтанки'),
  // Nevsky's north pavement is the sunny side (life.md 6.2)
  sunny: [1.3, 0.8],
  // naval cadets walk the embankments and the parade streets (life.md 6.1)
  cadets: true,
};
