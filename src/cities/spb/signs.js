/**
 * What hangs on the walls of Saint Petersburg: which address plate a house carries (docs/style/street.md 3.1), whose names the
 * invented tenants bear (4.3), the wartime inscription (5.3). Read through the city module: `theCity().signage` (../index.js); the
 * plates themselves are drawn by src/world/signage/build.js.
 */

/** The Petrograd Side, roughly (street.md 3.1: type C is more common there). Planar metres. */
export function onPetrogradSide(e, n) {
  return e >= -2300 && e <= 1000 && n >= (e < -1000 ? 1500 : 1250) && n <= 4000;
}

const CORE_SHARES = { A: 0.68, B: 0.07, C: 0.06, D: 0.01, F: 0.06, E: 0.003 };
const TIER_E_SHARES = { A: 0.25, B: 0.01, C: 0.05, D: 0.55, F: 0.04, E: 0 };

/**
 * The plate type of a building. The share of "nothing" of the table (0.12) is left out: the task wants a plate on
 * every addressed building; lanes (tier D) keep it (0.3 sets per building, street.md 2.2).
 * @returns {'A'|'B'|'C'|'D'|'E'|'F'|null}
 */
export function plateType(r, { tier, soviet, petro, historic }) {
  const base = soviet || tier === 'E' ? TIER_E_SHARES : CORE_SHARES;
  const w = { ...base };
  if (!soviet && tier === 'A') w.B = 0.15;
  if (!soviet && petro) w.C = 0.15;
  if (!historic) w.E = 0;
  const keys = Object.keys(w);
  const k = keys[r.weighted(keys.map((q) => w[q]))];
  if (tier === 'D' && r.chance(0.7)) return null;
  return k;
}

/** Share of the shop signs that are lit after dark (street.md 4.2: 65 %, more on a first-class street). */
const SIGN_LIT = { A: 0.85, B: 0.7 };

/** "Old Petersburg" trades that like a dark board with gilt letters (street.md 4.2). */
const OLD_TRADES = /^(shop:(bakery|books|antiques|pastry|confectionery|tea|coffee|wine|jewelry|watches|frame|art)|amenity:pharmacy|craft)/;

/** Real chains of the city as fallback names for invented tenants (street.md 4.3). */
const CHAINS = {
  'shop:convenience': ['Дикси', 'Пятёрочка', 'Магнит', 'Перекрёсток', 'ВкусВилл', 'Семишагофф'],
  'shop:bakery': ['Буше', 'Британские пекарни', 'Цех85', 'Люди Любят'],
  'amenity:cafe': ['Шоколадница', 'Кофе Хауз', 'Больше Кофе!', 'Пышки'],
  'amenity:fast_food': ['Теремок', 'Штолле', 'Столовая № 1'],
  'amenity:restaurant': ['Токио-Сити', 'Евразия', 'Мама Рома', 'Хачапури и вино'],
  'shop:alcohol': ['Красное & Белое', 'Градусы', 'Ароматный мир'],
  'amenity:pharmacy': ['Озерки', 'Невис', 'Петербургские аптеки', 'Фиалка'],
  'shop:books': ['Буквоед', 'Подписные издания'],
  'amenity:bank': ['Сбер', 'ВТБ', 'Банк Санкт-Петербург', 'Альфа-Банк'],
  'shop:mobile_phone': ['МТС', 'Билайн', 'МегаФон', 'Т2'],
  'shop:florist': ['Оранж'],
};

/** The two addresses of the wartime inscription (street.md 5.3), as [street, number]. */
const INSCRIPTION = Object.freeze([['Невский проспект', '14'], ['22-я линия В.О.', '7']]);

export default {
  plate: (r, h) => plateType(r, { ...h, petro: onPetrogradSide(h.e, h.n) }),
  cornerPlate: (r, h) => (onPetrogradSide(h.e, h.n) && r.chance(0.3) ? 'C' : h.sovietTile ? (r.chance(0.6) ? 'D' : 'A') : 'A'),
  sidePlate: (type) => (type === 'B' || type === 'E' || type === 'F' ? 'A' : type),
  parts: null,
  words: null,
  chains: CHAINS,
  oldTrades: OLD_TRADES,
  lit: SIGN_LIT,
  litElse: 0.65,
  inscription: INSCRIPTION,
  stair: 'Парадная',
  metro: 'box',
};
