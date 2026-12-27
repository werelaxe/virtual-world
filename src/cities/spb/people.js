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
const squares = { 'дворцовая площадь': 15, 'сенатская площадь': 10, 'исаакиевская площадь': 8, 'казанская площадь': 15, 'сенная площадь': 17, 'площадь восстания': 17, 'площадь искусств': 5.5, 'площадь островского': 5.5 };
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
