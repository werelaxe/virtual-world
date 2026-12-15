/**
 * City data for the carriages: stand sizes by season and the long ride (life.md §5, §5.4). Plain data.
 */

/**
 * Carriages waiting at a stand: `[summer min, summer max, winter min, winter max]`, matched on the stop's name
 * (city.json `sim.carriages.stops`). `street`: the stand must lie on a street of this name (the stop
 * "Невский проспект / Казанский собор" is treated as a stand on Казанская улица, life.md §5); `label`: the name
 * shown to the player.
 */
export const STANDS = Object.freeze([
  { match: 'Дворцовая', wait: [2, 4, 1, 2] },
  { match: 'Исаакиевская', wait: [1, 2, 1, 2] },
  { match: 'Сенатская', wait: [1, 2, 1, 2] },
  { match: 'Казанск', wait: [0, 1, 0, 1], street: 'Казанская улица', label: 'Казанская улица' },
  { match: 'Марсово', wait: [0, 1, 0, 1] },
  { match: 'Конюшенная', wait: [0, 1, 0, 1] },
]);

/** Stand rules for a stop name (a default for a stop the table does not know). */
export function standRules(name) {
  for (const s of STANDS) if (name.includes(s.match)) return s;
  return { match: name, wait: [1, 2, 0, 1] };
}

/**
 * The one-hour ride sold at Palace Square [S:P24]: Palace Square -> Admiralty -> St Isaac's -> Blue Bridge ->
 * Kryukov Canal -> Theatre Square -> New Holland -> Nicholas Palace -> Senate Square (and back). Points as
 * `[lat, lon, name]`, snapped to the nearest street a carriage may use.
 */
export const GRAND_ROUTE = Object.freeze({
  spb: [
    [59.9372, 30.31, 'Адмиралтейство'],
    [59.9338, 30.305, 'Исаакиевский собор'],
    [59.9322, 30.3086, 'Синий мост'],
    [59.9275, 30.2975, 'Крюков канал'],
    [59.9257, 30.2965, 'Театральная площадь'],
    [59.9295, 30.288, 'Новая Голландия'],
    [59.9334, 30.2918, 'Николаевский дворец'],
    [59.9362, 30.3034, 'Сенатская площадь'],
  ],
});
