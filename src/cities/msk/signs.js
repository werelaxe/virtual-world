/**
 * What hangs on the walls of Moscow (docs/style-msk/street.md 3, 4, 10.1): blue address plates, the figured "old Moscow" pair on
 * the houses before 1956 and in the show streets, the plain bar elsewhere; chains that trade in the city; a red letter over the
 * metro. Read through the city module: `theCity().signage` (../index.js). The other plate types of the document (the block plate,
 * the old light box) are not built yet.
 */

/** Streets for walking and show streets carry the figured plate whatever the age of the house. */
const SHOW = new Set(['P', 'A', 'V']);

/** A house of the time before the standard blocks: by its year, else by its style. */
const isOld = (h) => (h.yr > 0 ? h.yr < 1956 : h.historic || h.ar === 'stalinist' || h.ar === 'constructivism');

/** 85 % figured in the centre: nearly all old houses, few new ones [E]. */
const pick = (r, h) => (r.chance(isOld(h) || SHOW.has(h.tier) ? 0.94 : 0.1) ? 'MA' : 'MB');

const HISTORIC = new Set(['petrine_baroque', 'baroque', 'classicism', 'eclectic', 'brick_style', 'art_nouveau', 'neoclassical_revival']);

/** Names for invented tenants (street.md 4, "What the signs say"). */
const CHAINS = {
  'shop:convenience': ['ВкусВилл', 'ВкусВилл', 'Азбука daily', 'Магнолия', 'У Палыча', 'МясновЪ', 'Фасоль', 'Магнит', 'Пятёрочка'],
  'shop:bakery': ['Буханка', 'SeDelice', 'Хлебница', 'Монастырская выпечка', 'Франсуа'],
  'amenity:cafe': ['Surf Coffee', 'Cofix', 'Prime', 'Шоколадница', 'Дринкит', 'Даблби', 'Брусника', 'Stars Coffee', 'Правда Кофе'],
  'amenity:fast_food': ['One Price Coffee', 'Милти', 'Rostic\'s', 'Бургер Кинг', 'Вкусно — и точка', 'Теремок', 'Додо Пицца', 'Крошка Картошка', 'Стардогс'],
  'amenity:restaurant': ['Кофемания', 'Вареничная №1', 'Тануки', 'IL Патио', 'Хинкальная', 'Корчма', 'Сыроварня', 'Хачапури и вино', 'Чайхона №1', 'Якитория'],
  'amenity:bar': ['Настоишная', 'Моряк и чайка', 'Harat\'s', 'Практика', 'Евгенич'],
  'shop:alcohol': ['Винлаб', 'Красное & Белое', 'Ароматный мир', 'SimpleWine'],
  'amenity:pharmacy': ['36,6', 'Горздрав', 'Ригла', 'Столички', 'Неофарм', 'Планета здоровья'],
  'shop:books': ['Читай-город', 'Республика', 'Библио-Глобус', 'Москва'],
  'amenity:bank': ['Сбербанк', 'ВТБ', 'Альфа-Банк', 'Почта Банк', 'Газпромбанк', 'Россельхозбанк'],
  'shop:mobile_phone': ['МТС', 'Билайн', 'МегаФон', 'Т2'],
  'shop:florist': ['Цветочный склад', 'Цветочная база', 'Мосцветторг', 'Простоцветы'],
  'shop:clothes': ['Henderson', 'Lime', 'Familia', 'Gloria Jeans', 'O\'Stin'],
  'shop:beauty': ['Л\'Этуаль', 'Подружка', 'Золотое яблоко', 'Рив Гош'],
};

/** Words of the trades where the city says it in its own way. */
const WORDS = {
  'shop:bakery': ['ПЕКАРНЯ', 'БУЛОЧНАЯ', 'ХЛЕБ', 'КОНДИТЕРСКАЯ'],
  'amenity:cafe': ['КАФЕ', 'КОФЕЙНЯ', 'КОФЕ', 'КОФЕ С СОБОЙ', 'ЧАЙНАЯ'],
  'amenity:fast_food': ['ШАУРМА', 'БЛИННАЯ', 'ПИРОГИ', 'СТОЛОВАЯ', 'ПЕЛЬМЕННАЯ', 'ЧЕБУРЕЧНАЯ', 'КУРЫ ГРИЛЬ', 'БУРГЕРЫ'],
};

/** House numbers of the map name the parts of a plot in one word (`12с1`, `5к2 с3`, `вл7`): set them apart. */
function parts(number) {
  return number
    .replace(/^(?:владение|вл\.?|дом|д\.)\s*(?=\d)/i, '')
    .replace(/(?:корпус|корп\.?|[кk])\s*(\d+[а-яё]?)/gi, ' к$1')
    // (the map writes the letter of `с1` in Cyrillic and in Latin)
    .replace(/(?:строение|стр\.?|[сc])\s*(\d+(?:[-/]\d+)?[а-яё]?)/gi, ' с$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export default {
  plate: (r, h) => {
    const type = pick(r, h);
    // a house on a service way in the depth of a block has its plate as well, but not every one is seen [E]
    return h.tier === 'D' && r.chance(0.3) ? null : type;
  },
  cornerPlate: (r, h) => pick(r, { ...h, historic: HISTORIC.has(h.ar), tier: 'C' }),
  sidePlate: (type) => type,
  // the bottom of the set, metres above the pavement (2.8-3.5 in the document)
  plateY: 2.95,
  parts,
  words: WORDS,
  chains: CHAINS,
  // no boards with gilt letters of the "old Petersburg" kind
  oldTrades: null,
  // every sign must shine (902-ПП)
  lit: {},
  litElse: 1,
  inscription: [],
  stair: 'Подъезд',
  metro: 'letter',
};
