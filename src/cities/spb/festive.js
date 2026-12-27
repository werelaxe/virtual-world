/**
 * New Year in Saint Petersburg: what hangs and stands where from 1 December to 15 January. The facts and their sources
 * are in docs/style/life.md 10.6; `[E]` marks a place or a number that no source gives.
 *
 * Planar metres (e, n) from the city origin, as in the data files; read off the baked ground of 2026-12 and checked by
 * tests/festive.test.js (nothing on a roadway, on a crossing, in a house or in the way of people).
 *
 * The vocabulary of `sites[].parts` is that of src/world/festive/plan.js.
 */

/** Names over the counters: the goods named by the press for 2024/25 and 2025/26. */
export const FOOD = ['ГЛИНТВЕЙН', 'БЛИНЫ', 'ПЫШКИ', 'ТРДЕЛЬНИК', 'КОЛБАСКИ', 'ГОРЯЧИЙ ШОКОЛАД', 'ВАФЛИ', 'КРЕНДЕЛИ', 'ИВАН-ЧАЙ', 'ПИРОЖКИ', 'ПРЯНИКИ', 'КАРТОШКА'];
export const GOODS = ['ЁЛОЧНЫЕ ИГРУШКИ', 'ВАРЕЖКИ', 'ШАРФЫ И ШАПКИ', 'СВЕЧИ', 'МЁД', 'ПАСТИЛА', 'КЕРАМИКА', 'ДЕРЕВЯННЫЕ ИГРУШКИ', 'ПОДАРКИ', 'ВАРЕНЬЕ'];

export default {
  /** Days of the year the lights are up (Nevsky was lit by 2 December 2025; taken down from 14-15 January). */
  from: 335,
  to: 15,
  /** The great tree is lit on 20-21 December and stands till 14-15 January; it is put up in the first days of the month. */
  treeLit: 354,
  /** The fair: 13-14 December to 9-11 January; 12:00-21:00 (2026/27: 12 December to 10 January). */
  fair: { from: 346, to: 10, open: 12, close: 21 },

  /**
   * Nevsky 2025/26: 114 compositions on the posts, 21 on cables across it, 16.5 km of garlands (Fontanka, 02.12.2025).
   * The map has 111 of the street's twin lamps between the Admiralty and Vosstaniya Square: each carries a figure.
   */
  posts: { from: [80, -283], to: [2125, -784], reach: 26 },
  /** Firs in tubs on the pavement of Nevsky (peterburg2.ru, 2025/26) [E where]: free ground beside the lamp posts. */
  tubs: [[186.6, -321.8], [675.1, -414.9], [764, -437.4], [860.5, -462.5], [1094.5, -518.4], [1210.8, -547.4], [1314.3, -572.9], [1498.9, -618.5], [1731.3, -706.6], [1853.4, -736.6], [1947.5, -760.1], [2048.8, -785.3], [2112.9, -771.8]],

  /** Cables across Nevsky, wall to wall [E which]: e, n of both ends. Height of the anchors 12.4 m. */
  spans: {
    figure: 'palms',
    y: 12.4,
    sag: 0.9,
    list: [
      [262.2, -347.0, 271.8, -308.2], [287.3, -353.0, 296.7, -314.5], [318.6, -320.0, 309.2, -358.2], [343.6, -326.4, 334.1, -364.1], [393.2, -340.2, 384.3, -376.0],
      [687.2, -451.8, 696.8, -412.8], [753.7, -426.8, 744.0, -466.1], [783.7, -434.1, 773.1, -477.3],
      [1114.0, -514.9, 1103.6, -556.2], [1144.1, -521.9, 1133.6, -563.8],
      [1627.3, -684.3, 1637.0, -644.7], [1656.9, -693.2, 1667.2, -651.5], [1724.2, -665.4, 1713.8, -707.1],
      [1826.3, -737.4, 1837.0, -694.3], [1856.3, -744.7, 1867.0, -701.8], [1886.3, -752.1, 1897.1, -709.3], [1916.4, -759.5, 1926.6, -718.3], [1946.4, -766.8, 1957.0, -724.2],
      [1976.4, -774.3, 1987.0, -731.8], [2006.4, -781.6, 2017.0, -739.3], [2043.9, -746.0, 2033.5, -788.1],
    ],
  },
  /** Stars over Liteyny and Vladimirsky (Fontanka, 10.12.2024) [E which, how many]. */
  stars: {
    y: 11.6,
    sag: 0.8,
    list: [
      [1808.3, -640.3, 1778.4, -639.3], [1809.8, -590.3, 1779.6, -589.3], [1811.4, -540.3, 1780.8, -539.4], [1789.5, -289.7, 1823.2, -290.9], [1792.8, -239.8, 1824.2, -240.8], [1794.5, -189.8, 1824.9, -190.8],
      [1773.9, -779.8, 1803.5, -780.3], [1772.6, -819.8, 1803.0, -820.3], [1801.2, -860.4, 1771.3, -859.1], [1799.0, -900.4, 1769.9, -899.1], [1797.7, -940.3, 1768.7, -939.4],
    ],
  },

  /**
   * Trees with strings round trunk and limbs: along these lines, within `r` metres; `balls` hangs lit balls in the
   * crown (Bolshaya Konyushennaya: peterburg2.ru, 2025/26). The strings go to every `every`th tree [E].
   */
  trees: [
    { id: 'bkon', line: [[362, -338], [391, -225], [437.6, -32], [487, 210]], r: 15, every: 1, balls: 4 },
    { id: 'mkon', line: [[494, -368], [505, -322], [548, -138], [560, -80]], r: 14, every: 1 },
    { id: 'konnogv', line: [[-736, -502.8], [-900.7, -601.2], [-1138.6, -742.6]], r: 13, every: 2 },
    { id: 'arts', line: [[840, -215], [915, -190]], r: 34, every: 2 },
    { id: 'klen', line: [[1322, -127], [1369.5, -262.8]], r: 20, every: 1 },
    { id: 'msad', line: [[1247.7, -362], [1206, -535]], r: 10, every: 1 },
  ],

  /**
   * Shop fronts with garlands round the doors and icicle strings under the sign band (Karavannaya, Bolshaya
   * Konyushennaya: Fontanka, 30.12.2025); `share` of the fronts [E].
   */
  fronts: {
    share: 0.3,
    streets: ['Невский проспект', 'Большая Конюшенная улица', 'Малая Конюшенная улица', 'Малая Садовая улица', 'Караванная улица', 'Итальянская улица', 'Большая Морская улица', 'Садовая улица', 'Литейный проспект', 'Владимирский проспект', 'Михайловская улица'],
  },

  sites: [
    {
      id: 'palace',
      name: 'Дворцовая площадь',
      at: [29, -35],
      r: 60,
      parts: [
        // on the axis from the Column to the arch: in the photographs the angel stands right behind the tree
        { k: 'great', at: [29, -35] },
        { k: 'fenceRing', at: [29, -35], r: 8.6, n: 26 },
        { k: 'ring', m: 'fir', at: [29, -35], r: 7.1, n: 10, s: 0.9 },
        { k: 'thing', m: 'nutcracker', at: [22.6, -31.6], face: [-0.7, 0.7] },
        { k: 'thing', m: 'nutcracker', at: [30.6, -27.9], face: [0.25, 0.97] },
        { k: 'thing', m: 'presents', at: [25.3, -29.0], face: [-0.5, 0.85], s: 1.3 },
        { k: 'thing', m: 'presents', at: [35.6, -38.2], face: [0.9, -0.4], s: 1.2 },
      ],
    },
    {
      id: 'slide',
      name: 'Рождественская горка',
      // 65 m long, 8 m high, by the passage to the Pevchesky Bridge; the start is at the Moika end
      at: [139, 78],
      r: 60,
      fair: true,
      parts: [
        { k: 'slide', foot: [112.3, 59.6], dir: [0.793, 0.61] },
        { k: 'gate', m: 'slideGate', at: [104.5, 53.6], face: [-0.793, -0.61], sign: ['САНКТ-ПЕТЕРБУРГ', 'РОЖДЕСТВЕНСКАЯ ГОРКА'], signY: 4.72, cap: 0.3, width: 6.2 },
        { k: 'row', m: 'chalet', from: [122.7, 82.1], to: [132.3, 89.5], n: 3, face: [0.61, -0.793], kinds: 'fgf' },
        { k: 'tables', at: [[125.5, 78.7], [132.6, 84.1]] },
        { k: 'thing', m: 'bigFir', at: [114.3, 70.1], s: 2.9 },
        { k: 'picketRing', at: [114.3, 70.1], r: 2.85, n: 9, tint: 0xb5141c },
        { k: 'starLines', from: [120.6, 72.4], to: [153.1, 97.4], n: 4, h: 6 },
      ],
    },
    {
      id: 'manezh',
      name: 'Манежная площадь',
      at: [1310, -361],
      r: 45,
      fair: true,
      parts: [
        { k: 'gate', m: 'gate', at: [1279.4, -361.8], face: [-0.98, 0.18], sign: ['РОЖДЕСТВЕНСКАЯ', 'ЯРМАРКА'], signY: 4.06, cap: 0.24, width: 3.5 },
        { k: 'row', m: 'chalet', from: [1284.5, -364.7], to: [1331, -375.4], n: 11, face: [0.224, 0.974], kinds: 'fgfgsfgfggf' },
        { k: 'row', m: 'chalet', from: [1301.5, -353.2], to: [1330.5, -342.9], n: 7, face: [0.334, -0.943], kinds: 'gfgfgsf' },
        { k: 'thing', m: 'bigFir', at: [1301.5, -361], s: 3.6 },
        { k: 'picketRing', at: [1301.5, -361], r: 3.55, n: 11, tint: 0xe8e4d8 },
        { k: 'rink', at: [1323, -358.6], dir: [0.996, -0.087], hx: 9.5, hz: 5.5 },
        { k: 'tables', at: [[1289.5, -360.6], [1294, -358.6], [1307, -366.2], [1308.5, -355], [1336, -368.5]] },
        { k: 'ceiling', at: [1301.5, -361], y: 9.1, to: [[1284.5, -364.7], [1298, -367.8], [1307, -369.9], [1316, -372], [1301.5, -353.2], [1311, -349.8], [1320, -346.6], [1279.4, -361.8]], ye: 3.4 },
      ],
    },
    {
      id: 'msad',
      name: 'Малая Садовая улица',
      at: [1229, -440],
      r: 90,
      fair: true,
      parts: [
        // the vault of white openwork arches with strings between them; the width is that of the street
        { k: 'vault', from: [1246.6, -366.4], to: [1213.4, -504.4], n: 12, w: 19.2, h: 7.6, shift: 0.85 },
        { k: 'fountain', at: [1208.9, -521.1], h: 6.4 },
        // chalets on both sides, between the lamps and clear of the side entrances
        { k: 'stalls', from: [1247.7, -362.0], to: [1210.7, -515.6], west: 5.5, east: -4.6, s: { west: [17.5, 23.5, 27.5, 35.5, 41.5, 46, 56, 62, 86, 97.5, 104, 116], east: [27.5, 33, 37.5, 46, 52, 57.5, 66, 87, 92, 97.5, 107, 113, 118] } },
      ],
    },
    {
      id: 'klen',
      name: 'Кленовая улица',
      at: [1366, -195],
      r: 60,
      fair: true,
      parts: [
        { k: 'carousel', at: [1370, -190.6], s: 0.9 },
        { k: 'picketRing', at: [1370, -190.6], r: 4.25, n: 14, tint: 0xd9a52c, gap: [0, 2] },
      ],
    },
    {
      id: 'blue',
      name: 'Исаакиевская площадь, Синий мост',
      at: [-376, -835],
      r: 40,
      parts: [{ k: 'garden', at: [-373.2, -836.4], dir: [0.905, 0.426], nx: 7, nz: 3, dx: 4.6, dz: 4.6 }],
    },
    {
      id: 'konnogv',
      name: 'Конногвардейский бульвар',
      at: [-800, -541],
      r: 90,
      parts: [
        { k: 'tunnel', from: [-744.6, -508.0], dir: [-0.859, -0.512], n: 15, step: 2.6, w: 5.2, h: 4.5, who: 'peter' },
        { k: 'tunnel', from: [-845.5, -568.2], dir: [-0.859, -0.512], n: 15, step: 2.6, w: 5.2, h: 4.5, who: 'catherine' },
      ],
    },
    {
      id: 'alexgarden',
      name: 'Александровский сад',
      at: [-335, -280],
      r: 120,
      parts: [
        // «Млечный путь» and «Дорога звездопадов» on the long alley
        { k: 'sky', from: [-251.8, -214.2], to: [-320.9, -267.2], w: 6.8, y: 5.6, step: 3.0 },
        { k: 'comets', from: [-348, -289.8], to: [-434, -355.9], n: 8, w: 5.4, h: 4.6 },
      ],
    },
    {
      id: 'arts',
      name: 'Площадь Искусств',
      at: [882, -196],
      r: 60,
      parts: [
        { k: 'tent', at: [838, -214], r: 6.2, top: 7.6, eave: 3.1 },
        { k: 'tent', at: [902, -174], r: 6.2, top: 7.6, eave: 3.1 },
        { k: 'sky', from: [895.6, -199.9], to: [912.4, -204.0], w: 7, y: 5.2, step: 2.8 },
      ],
    },
    {
      id: 'spit',
      name: 'Стрелка Васильевского острова',
      at: [-493, 539],
      r: 40,
      parts: [
        // «Парад планет»: radius, colour, ring
        {
          k: 'planets',
          from: [-484, 556],
          to: [-503, 521],
          list: [[0.5, 0xb59a80], [0.85, 0xf0cf94], [0.9, 0x4d88d8], [0.65, 0xd8633a], [1.7, 0xe2b184], [1.35, 0xe8cf9a, 1], [1.05, 0x9fdce4], [1.0, 0x3f62d8]],
        },
      ],
    },
    {
      id: 'mkon',
      name: 'Малая Конюшенная улица',
      at: [514, -299],
      r: 40,
      parts: [
        // between the two rows of lindens, open where the bronze policeman stands
        { k: 'labyrinth', from: [507.5, -321.7], to: [513.2, -298.9], n: 8, w: 3.4, h: 3.1 },
        { k: 'labyrinth', from: [515.4, -290.2], to: [517.4, -281.9], n: 4, w: 3.4, h: 3.1 },
      ],
    },
    {
      id: 'wcanal',
      name: 'Зимняя канавка',
      at: [122, 326],
      r: 40,
      parts: [{ k: 'canalArches', at: [[108, 346], [120, 330], [128.5, 318], [137, 306]], across: [0.79, 0.613], w: 14.5, h: 5.4, y: 1.0 }],
    },
  ],
};
