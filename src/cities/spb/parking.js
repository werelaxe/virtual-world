/**
 * Who stands where at the kerbs of Saint Petersburg: tourist coaches, taxi ranks, patrol cars (docs/style/life.md 3.1, 3.3).
 * Key `parking` of the city module (../index.js says what the shared code asks).
 */
import { isMain } from './streets.js';

/** The stations people arrive at with luggage: the termini (the baked list also holds halts and goods yards). */
const terminus = /вокзал|^Санкт-Петербург-/i;

/**
 * Where tourist coaches wait (life.md §3.3), as far as the streets there have a parking strip in the data: the south
 * side of St Isaac's, the Strelka (the drive round the Exchange), the fortress (Troitskaya square). The other places
 * of that list (Konyushennaya and Senate squares, the Palace embankment) have no strip: a coach would stand in a lane.
 */
const COACH_STREETS = /^(Исаакиевская площадь|Биржевой проезд|Троицкая площадь( П\.С\.)?|Конюшенная площадь|Дворцовый проезд)$/;
/**
 * Where a patrol car stands (life.md §3.3: one at each end of Palace Square, one at площадь Восстания): a street
 * with cars at its kerb, or one where nobody else may stop (Адмиралтейский проезд: no stopping on the map), the piece of
 * it nearest to `by` when that is given. Where nobody can stand on the street
 * itself (the square is all lanes), the piece of the street `or` nearest to it.
 */
const police = [
  { street: /^Адмиралтейский проезд$/, by: /^Дворцовая площадь$/ },
  { street: /^набережная реки Мойки$/, by: /^Дворцовая площадь$/ },
  { street: /^площадь Восстания$/, by: null, or: /^улица Восстания$/ },
];

/**
 * The embankments of the canals and small rivers of the centre: both kerbs lined with parked cars nose to tail, whatever
 * the tier of the street (street.md 2.2, "Canal embankments"; photograph of the Griboedov canal in October in the review
 * of wave p1). Not the embankments of the Neva (through roads) and not the Obvodny canal (a trunk road). Where the map
 * gives a kerb no row the shared code adds one half on the pavement, but never on the footway by the railing of the
 * water (src/sim/traffic/parked.js).
 */
const LINED = /^набережная (канала Грибоедова|реки Мойки|реки Фонтанки|Крюкова канала|реки Пряжки|Лебяжьей канавки|Зимней канавки)$/;
/** The share of such a kerb that is taken [E: the upper end of tier C]. */
const LINED_SHARE = 0.92;

export default {
  terminus,
  coach: (name) => COACH_STREETS.test(name),
  police,
  // no car stands on Nevsky at all (street.md 2.2)
  never: isMain,
  // a street lined at both kerbs: the share of the kerb taken (0: the tier decides)
  lined: (name) => (LINED.test(name) ? LINED_SHARE : 0),
};
