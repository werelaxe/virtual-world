/**
 * Where boats go in each city: routes (as waypoints on the water), landings and moored ships.
 * Saint Petersburg follows life.md 8.2 (routes and schedules), 8.3 (traffic per waterway), 8.5 (ships that do
 * not move) and street.md 7.4 (landings at the descents). Positions are lat/lon; they are snapped to the
 * water graph at run time. DOM-free.
 *
 * A route waypoint: `[lat, lon, name?, flags?]` where `name` restricts the snap to edges of that waterway and
 * flags `'turn'` makes the route turn round there (open water only).
 */
import { NAVY_DAYS } from './schedule.js';

/**
 * @typedef {Object} RouteDef
 * @property {string} id
 * @property {string} label Russian name of the trip (shown when riding)
 * @property {Array<[number, number, string?, string?]>} points
 * @property {boolean} closed
 * @property {string[]} types vessel types that work this route, by weight `typeWeights`
 * @property {number[]} [typeWeights]
 * @property {number} weight share of the boats of a waterway that follow this route
 * @property {boolean} [night] runs after 23:00 (Neva only)
 */

/**
 * The middle line of the Neva from Blagoveshchensky Bridge to Trinity Bridge, `[lat, lon]`, and the grey ships of Navy Day on
 * it (life.md 8.5): `[type, metres along it, metres to the right of it]`, clear of the lanes, the convoy and the night flotilla.
 */
const MIDDLE = [[59.93508, 30.28978], [59.9359, 30.29257], [59.93654, 30.29492], [59.93791, 30.29955], [59.93948, 30.3039], [59.94106, 30.30828], [59.94192, 30.31039], [59.94396, 30.31392], [59.94566, 30.31686], [59.9469, 30.32136], [59.9482, 30.32607], [59.9493, 30.33041]];
function navy(list) {
  const kx = 111320 * Math.cos((59.94 * Math.PI) / 180), kz = 111320;
  return list.map(([type, s, d], k) => {
    let i = 0;
    let l = 0;
    for (let a = 0; ; i++) {
      l = Math.hypot((MIDDLE[i + 1][1] - MIDDLE[i][1]) * kx, (MIDDLE[i + 1][0] - MIDDLE[i][0]) * kz);
      if (a + l >= s || i === MIDDLE.length - 2) {
        s -= a;
        break;
      }
      a += l;
    }
    const e = ((MIDDLE[i + 1][1] - MIDDLE[i][1]) * kx) / l, n = ((MIDDLE[i + 1][0] - MIDDLE[i][0]) * kz) / l;
    // right of the way is (n, -e) in metres east and north
    const lat = MIDDLE[i][0] + (n * s - e * d) / kz, lon = MIDDLE[i][1] + (e * s + n * d) / kx;
    return { type, lat, lon, to: [lat + (n * 100) / kz, lon + (e * 100) / kx], days: NAVY_DAYS, key: `navy-${k}`, label: 'Корабль на параде ко Дню Военно-Морского Флота' };
  });
}

/** @type {Object<string, {routes: RouteDef[], landings: Object[], moored: Object[], flotilla: Object|null}>} */
export const PLACES = {
  spb: {
    routes: [
      {
        // the standard rivers-and-canals loop (life.md 8.2): Fontanka north, the Neva, the Winter Canal, the
        // Moika west, the Kryukov Canal south, the Fontanka back east
        id: 'classic',
        label: 'Реки и каналы: Фонтанка, Нева, Зимняя канавка, Мойка, Крюков канал',
        closed: true,
        points: [
          [59.9341, 30.3431, 'Фонтанка'],
          [59.9445, 30.3393, 'Фонтанка'],
          [59.9493, 30.3290, 'Нева'],
          [59.9418, 30.3180, 'Зимняя канавка'],
          [59.9402, 30.3193, 'Мойка'],
          [59.9318, 30.3060, 'Мойка'],
          [59.9245, 30.2967, 'Крюков канал'],
          [59.9175, 30.3040, 'Фонтанка'],
          [59.9290, 30.3330, 'Фонтанка'],
        ],
        types: ['fontanka', 'moika', 'launch'],
        typeWeights: [6, 3, 1],
        weight: 1,
      },
      {
        // the other way round, without the Winter Canal: that passage has room for one boat at a time and no way out, so
        // the skippers take it in one direction only, from the Neva (two loops that met in it kept five boats waiting
        // for minutes); this one goes up the Moika past the Field of Mars and out to the Neva by the Fontanka
        id: 'classic-back',
        label: 'Реки и каналы: Крюков канал, Мойка, Фонтанка, Нева',
        closed: true,
        points: [
          [59.9290, 30.3330, 'Фонтанка'],
          [59.9175, 30.3040, 'Фонтанка'],
          [59.9245, 30.2967, 'Крюков канал'],
          [59.9318, 30.3060, 'Мойка'],
          [59.9402, 30.3193, 'Мойка'],
          [59.9416, 30.3300, 'Мойка'],
          [59.9412, 30.3370, 'Мойка'],
          [59.9445, 30.3393, 'Фонтанка'],
          [59.9478, 30.3330, 'Нева'],
          [59.9440, 30.3200, 'Нева', 'turn'],
          [59.9478, 30.3330, 'Нева'],
          [59.9445, 30.3393, 'Фонтанка'],
          [59.9341, 30.3431, 'Фонтанка'],
        ],
        types: ['fontanka', 'moika', 'launch'],
        typeWeights: [5, 3, 1],
        weight: 0.6,
      },
      {
        // the Griboyedov Canal tour (life.md 8.2): small boats only, about 30 bridges
        id: 'griboedov',
        label: 'Канал Грибоедова: тридцать мостов',
        closed: true,
        points: [
          [59.9408, 30.3285, 'канал Грибоедова'],
          [59.9353, 30.3266, 'канал Грибоедова'],
          [59.9280, 30.3140, 'канал Грибоедова'],
          [59.9230, 30.3010, 'канал Грибоедова'],
          [59.9205, 30.3000, 'Крюков канал'],
          [59.9175, 30.3040, 'Фонтанка'],
          [59.9341, 30.3431, 'Фонтанка'],
          [59.9400, 30.3405, 'Фонтанка'],
          [59.9412, 30.3370, 'Мойка'],
          [59.9416, 30.3300, 'Мойка'],
        ],
        types: ['moika', 'launch', 'runabout', 'rib'],
        typeWeights: [5, 3, 1, 1],
        weight: 0.8,
      },
      {
        // small craft round the Moika and the Fontanka without the Neva
        id: 'moika-fontanka',
        label: 'Мойка и Фонтанка',
        closed: true,
        points: [
          [59.9416, 30.3300, 'Мойка'],
          [59.9412, 30.3370, 'Мойка'],
          [59.9400, 30.3405, 'Фонтанка'],
          [59.9341, 30.3431, 'Фонтанка'],
          [59.9175, 30.3040, 'Фонтанка'],
          [59.9245, 30.2967, 'Крюков канал'],
          [59.9318, 30.3060, 'Мойка'],
          [59.9402, 30.3193, 'Мойка'],
        ],
        types: ['launch', 'runabout', 'rib', 'taxi', 'moika'],
        typeWeights: [4, 2, 2, 1, 2],
        weight: 0.6,
      },
      {
        // Neva cruises: between the English Embankment and the Liteyny Bridge, turning in the wide river
        id: 'neva',
        label: 'Нева: от Английской набережной до Литейного моста',
        closed: true,
        points: [
          [59.9335, 30.2880, 'Большая Нева', 'turn'],
          [59.9405, 30.3070, 'Большая Нева'],
          [59.9470, 30.3200, 'Нева'],
          [59.9520, 30.3480, 'Нева', 'turn'],
          [59.9470, 30.3200, 'Нева'],
          [59.9405, 30.3070, 'Большая Нева'],
        ],
        // (and now and then a harbour tug on its way)
        types: ['neva', 'banquet', 'fontanka', 'taxi', 'rib', 'launch', 'tug', 'police', 'rescue'],
        typeWeights: [5, 1, 3, 2, 2, 1, 0.6, 0.7, 0.7],
        weight: 1,
        night: true,
      },
      {
        // the upper river: from the fortress under the Trinity and Liteyny bridges round the bend at Smolny, turning
        // before Bolsheokhtinsky Bridge (life.md 8.2)
        id: 'neva-east',
        label: 'Нева: от Петропавловской крепости до Смольного',
        closed: true,
        points: [
          [59.9465, 30.3190, 'Нева', 'turn'],
          [59.9527, 30.3560, 'Нева'],
          [59.9545, 30.3830, 'Нева'],
          [59.9450, 30.4000, 'Нева', 'turn'],
          [59.9545, 30.3830, 'Нева'],
          [59.9527, 30.3560, 'Нева'],
        ],
        types: ['neva', 'banquet', 'fontanka', 'taxi', 'rib', 'launch', 'tug', 'police', 'rescue'],
        typeWeights: [5, 1, 3, 2, 2, 1, 1, 0.5, 0.7],
        weight: 1,
        night: true,
      },
      {
        // from the reach above Liteyny Bridge past the cruiser Aurora up the Bolshaya Nevka (the way from the Trinity
        // side would be a hairpin round the corner of the two rivers)
        id: 'nevka',
        label: 'Нева и Большая Невка мимо «Авроры»',
        closed: true,
        points: [
          [59.9530, 30.3600, 'Нева', 'turn'],
          [59.9540, 30.3395, 'Большая Невка'],
          [59.9612, 30.3390, 'Большая Невка'],
          [59.9700, 30.3310, 'Большая Невка', 'turn'],
          [59.9612, 30.3390, 'Большая Невка'],
          [59.9540, 30.3395, 'Большая Невка'],
        ],
        types: ['neva', 'fontanka', 'taxi', 'rib', 'launch', 'tug'],
        typeWeights: [2, 3, 2, 3, 3, 0.6],
        weight: 0.8,
      },
      {
        // the big glazed Fontanka boats from the Anichkov Bridge down the Fontanka to the Neva and back
        id: 'fontanka-neva',
        label: 'Фонтанка и Нева',
        closed: true,
        points: [
          [59.9312, 30.3425, 'Фонтанка', 'turn'],
          [59.9400, 30.3405, 'Фонтанка'],
          [59.9445, 30.3393, 'Фонтанка'],
          [59.9478, 30.3330, 'Нева'],
          [59.9440, 30.3200, 'Нева', 'turn'],
          [59.9478, 30.3330, 'Нева'],
          [59.9445, 30.3393, 'Фонтанка'],
          [59.9400, 30.3405, 'Фонтанка'],
        ],
        types: ['fontanka', 'moika', 'launch'],
        typeWeights: [6, 2, 1],
        weight: 0.8,
      },
      {
        // round the Peter and Paul Fortress: the Neva, the Kronverk strait, the Malaya Neva
        id: 'fortress',
        label: 'Вокруг Петропавловской крепости',
        closed: true,
        points: [
          [59.9469, 30.3215, 'Нева'],
          [59.9513, 30.3238, 'Кронверкский пролив'],
          [59.9524, 30.3151, 'Кронверкский пролив'],
          [59.9490, 30.3086, 'Кронверкский пролив'],
          [59.9460, 30.3084, 'Малая Нева'],
        ],
        types: ['rib', 'launch', 'runabout', 'taxi'],
        typeWeights: [3, 2, 2, 1],
        weight: 0.5,
      },
      {
        // round the Strelka into the Malaya Neva as far as the Tuchkov Bridge, and back up the river
        id: 'strelka',
        label: 'Нева и Малая Нева вокруг Стрелки',
        closed: true,
        points: [
          [59.9478, 30.2915, 'Малая Нева', 'turn'],
          [59.9462, 30.3060, 'Малая Нева'],
          [59.9470, 30.3200, 'Нева'],
          [59.9506, 30.3390, 'Нева', 'turn'],
          [59.9470, 30.3200, 'Нева'],
          [59.9462, 30.3060, 'Малая Нева'],
        ],
        types: ['neva', 'fontanka', 'taxi', 'rib', 'launch', 'tug'],
        typeWeights: [2, 3, 2, 2, 3, 0.6],
        weight: 0.6,
      },
      {
        // the lower river, past the icebreaker «Красин» and the submarine to where the gulf begins, turning above
        // Blagoveshchensky Bridge
        id: 'neva-lower',
        label: 'Большая Нева: мимо «Красина» к заливу',
        closed: true,
        points: [
          [59.9385, 30.3010, 'Большая Нева', 'turn'],
          [59.9339, 30.2855, 'Большая Нева'],
          [59.9273, 30.2716, 'Большая Нева'],
          [59.9185, 30.2645, 'Большая Нева', 'turn'],
          [59.9273, 30.2716, 'Большая Нева'],
          [59.9339, 30.2855, 'Большая Нева'],
        ],
        types: ['neva', 'banquet', 'fontanka', 'taxi', 'rib', 'launch', 'tug', 'pilot', 'police', 'rescue'],
        typeWeights: [4, 0.7, 2, 2, 2, 2, 1.6, 1, 0.5, 0.5],
        weight: 0.8,
        night: true,
      },
      {
        // the Malaya Neva below Tuchkov Bridge, along Petrovsky Island to the open water
        id: 'malaya-neva',
        label: 'Малая Нева: от Стрелки к Петровскому острову',
        closed: true,
        points: [
          [59.9465, 30.2985, 'Малая Нева', 'turn'],
          [59.9500, 30.2827, 'Малая Нева'],
          [59.9540, 30.2709, 'Малая Нева'],
          [59.9602, 30.2454, 'Малая Нева'],
          [59.9627, 30.2325, 'Малая Нева', 'turn'],
          [59.9602, 30.2454, 'Малая Нева'],
          [59.9540, 30.2709, 'Малая Нева'],
          [59.9500, 30.2827, 'Малая Нева'],
        ],
        types: ['neva', 'fontanka', 'taxi', 'rib', 'launch', 'runabout', 'tug'],
        typeWeights: [2, 2, 2, 3, 4, 2, 0.8],
        weight: 0.6,
      },
      {
        // the northern arms: down the Malaya Nevka between Kamenny, Krestovsky and Petrogradsky islands and back
        id: 'malaya-nevka',
        label: 'Малая Невка: вдоль Каменного и Крестовского островов',
        closed: true,
        points: [
          [59.9760, 30.3269, 'Большая Невка', 'turn'],
          [59.9781, 30.3036, 'Малая Невка'],
          [59.9723, 30.2847, 'Малая Невка'],
          [59.9654, 30.2759, 'Малая Невка'],
          [59.9653, 30.2479, 'Малая Невка'],
          [59.9665, 30.2335, 'Малая Невка', 'turn'],
          [59.9653, 30.2479, 'Малая Невка'],
          [59.9654, 30.2759, 'Малая Невка'],
          [59.9723, 30.2847, 'Малая Невка'],
          [59.9781, 30.3036, 'Малая Невка'],
        ],
        types: ['launch', 'rib', 'runabout', 'taxi', 'fontanka', 'neva'],
        typeWeights: [4, 3, 3, 2, 1, 1],
        weight: 0.6,
      },
      {
        // down the Srednyaya Nevka between Yelagin and Krestovsky islands and back
        id: 'elagin',
        label: 'Средняя Невка: вдоль Елагина острова',
        closed: true,
        points: [
          [59.9794, 30.2735, 'Средняя Невка', 'turn'],
          [59.9760, 30.2699, 'Средняя Невка'],
          [59.9755, 30.2603, 'Средняя Невка'],
          [59.9770, 30.2502, 'Средняя Невка'],
          [59.9789, 30.2375, 'Средняя Невка', 'turn'],
          [59.9770, 30.2502, 'Средняя Невка'],
          [59.9755, 30.2603, 'Средняя Невка'],
          [59.9760, 30.2699, 'Средняя Невка'],
        ],
        types: ['launch', 'rib', 'runabout', 'taxi'],
        typeWeights: [4, 2, 3, 1],
        weight: 0.5,
      },
      {
        // above Bolsheokhtinsky Bridge: past the Lavra and under Alexander Nevsky Bridge
        id: 'neva-upper',
        label: 'Нева: от Смольного вверх по реке',
        closed: true,
        points: [
          [59.9513, 30.4031, 'Нева', 'turn'],
          [59.9448, 30.4018, 'Нева'],
          [59.9389, 30.4002, 'Нева'],
          [59.9295, 30.3946, 'Нева'],
          [59.9242, 30.3972, 'Нева'],
          [59.9188, 30.4050, 'Нева'],
          [59.9112, 30.4155, 'Нева', 'turn'],
          [59.9188, 30.4050, 'Нева'],
          [59.9242, 30.3972, 'Нева'],
          [59.9295, 30.3946, 'Нева'],
          [59.9389, 30.4002, 'Нева'],
          [59.9448, 30.4018, 'Нева'],
        ],
        types: ['neva', 'banquet', 'taxi', 'rib', 'launch', 'tug'],
        typeWeights: [3, 0.6, 1, 2, 2, 2],
        weight: 0.6,
        night: true,
      },
    ],
    /** Ways of their own: the ships of the night convoy (life.md 10.4) and the hydrofoils to Peterhof. */
    special: [
      {
        // up the river from the sea, through the lifting spans
        id: 'convoy-up',
        closed: false,
        tall: true,
        gated: false,
        calls: false,
        points: [
          [59.9230, 30.2600, 'Большая Нева'],
          [59.9410, 30.3075, 'Большая Нева'],
          [59.9470, 30.3200, 'Нева'],
          [59.9520, 30.3480, 'Нева'],
          [59.9540, 30.3860, 'Нева'],
        ],
        types: ['cargo'],
      },
      {
        // and down to the sea
        id: 'convoy-down',
        closed: false,
        tall: true,
        gated: false,
        calls: false,
        points: [
          [59.9540, 30.3860, 'Нева'],
          [59.9520, 30.3480, 'Нева'],
          [59.9470, 30.3200, 'Нева'],
          [59.9410, 30.3075, 'Большая Нева'],
          [59.9230, 30.2600, 'Большая Нева'],
        ],
        types: ['cargo'],
      },
      {
        // the hydrofoils: from the pier at the Hermitage down the river to the gulf, and back
        id: 'meteor',
        label: 'Метеор',
        closed: false,
        gated: false,
        calls: false,
        points: [
          [59.9433, 30.3160, 'Нева'],
          [59.9410, 30.3075, 'Большая Нева'],
          [59.9172, 30.2606, 'Большая Нева'],
        ],
        types: ['meteor'],
        // (off the foils inside the city reach, 20-25 km/h; it rises below Blagoveshchensky Bridge: life.md 8.1)
        city: { bridge: 'Благовещенский мост', below: true, v: 6.6 },
      },
      {
        id: 'meteor-back',
        label: 'Метеор',
        closed: false,
        gated: false,
        calls: false,
        points: [
          [59.9172, 30.2606, 'Большая Нева'],
          [59.9410, 30.3075, 'Большая Нева'],
          [59.9465, 30.3190, 'Нева'],
        ],
        types: ['meteor'],
        city: { bridge: 'Благовещенский мост', below: false, v: 6.6 },
      },
    ],
    /**
     * Landings: `[lat, lon, waterway, label, kind]`. kind `canal` (pontoon with a tent), `neva` (a bigger
     * floating stage), `meteor` (the hydrofoil pier). Canal landings are added every 350-500 m besides these.
     */
    landings: [
      [59.9338, 30.3434, 'Фонтанка', 'Причал у Аничкова моста', 'canal'],
      [59.9333, 30.3423, 'Фонтанка', 'Причал «Фонтанка, 27»', 'canal'],
      [59.9419, 30.3226, 'Мойка', 'Причал «Мойка, 12»', 'canal'],
      [59.9355, 30.3260, 'канал Грибоедова', 'Причал у Казанского моста', 'canal'],
      [59.9410, 30.3265, 'Мойка', 'Причал «Конюшенное ведомство»', 'canal'],
      [59.9394, 30.3045, 'Большая Нева', 'Дворцовая пристань', 'neva'],
      [59.9368, 30.3016, 'Большая Нева', 'Сенатская пристань', 'neva'],
      [59.9337, 30.2898, 'Большая Нева', 'Английская набережная', 'neva'],
      [59.9419, 30.3152, 'Нева', 'Дворцовая набережная', 'neva'],
    ],
    /**
     * Moored ships (life.md 8.5): `{ type, lat, lon, heading?, months?, label }`. Heading: compass degrees of
     * the bow; omitted: along the bank. `months`: 1-based months when the ship is there (default all year), `days`: days of
     * the year, first and last; `to`: at anchor in the stream, bows that way.
     */
    moored: [
      // (the frigates «Благодать» and «Магадан» that are restaurants are landmark models of their own)
      { type: 'restaurant', lat: 59.9518, lon: 30.3240, water: 'Кронверкский пролив', label: 'Плавучий ресторан', key: 'Плавучий ресторан' },
      { type: 'restaurant', lat: 59.9440, lon: 30.2950, label: 'Дебаркадер на Малой Неве' },
      { type: 'restaurant', lat: 59.9462, lon: 30.3012, water: 'Малая Нева', label: 'Плавучий ресторан у набережной Макарова' },
      { type: 'restaurant', lat: 59.9590, lon: 30.3375, water: 'Большая Невка', label: 'Плавучий ресторан у Петроградской набережной' },
      { type: 'restaurant', lat: 59.9531, lon: 30.3310, water: 'Нева', label: 'Плавучий ресторан у Петровской набережной' },
      { type: 'restaurant', lat: 59.9400, lon: 30.2995, water: 'Большая Нева', label: 'Плавучий ресторан у Академии художеств' },
      { type: 'cruise', lat: 59.9326, lon: 30.2850, months: [5, 6, 7, 8, 9], label: 'Речной круизный теплоход' },
      { type: 'cruise', lat: 59.9345, lon: 30.2795, water: 'Большая Нева', months: [5, 6, 7, 8, 9], label: 'Круизный теплоход у набережной Лейтенанта Шмидта' },
      { type: 'cruise', lat: 59.9290, lon: 30.2760, water: 'Большая Нева', months: [6, 7, 8], label: 'Круизный теплоход у Горного института' },
      { type: 'cruise', lat: 59.9230, lon: 30.3960, water: 'Нева', months: [5, 6, 7, 8, 9], label: 'Речной круизный теплоход у Речного вокзала' },
      { type: 'barque', lat: 59.9360, lon: 30.2830, water: 'Большая Нева', months: [6, 7], label: 'Учебный парусник у набережной Лейтенанта Шмидта' },
      { type: 'frigate', lat: 59.9345, lon: 30.2900, water: 'Большая Нева', months: [6, 7, 8], label: 'Парусник у Английской набережной' },
      // Navy Day: at anchor in line along the middle of the river, bows to the stream
      ...navy([['corvette', 300, -21], ['sweeper', 470, -21], ['submarine', 610, -24], ['sweeper', 945, -20], ['corvette', 1525, -12], ['corvette', 2220, 0], ['sweeper', 2385, -16]]),
    ],
    /** The night flotilla before Palace Bridge opens (life.md 10.4, 8.4). */
    flotilla: { bridge: 'Дворцовый мост', lat: 59.9411, lon: 30.3082 },
    /**
     * The pier of the hydrofoils to Peterhof (life.md 8.1, 8.2), at the wall of the Palace Embankment. `gap`: the
     * water between the wall and the foils, metres, where the pontoon floats.
     */
    meteor: { pier: [59.9424, 30.3165], water: 'Нева', gap: 5.3 },
    /** The pier of the catamarans to Kronstadt (life.md 8.1, 8.2), further up the same wall. */
    catamaran: { pier: [59.9440, 30.3204], water: 'Нева', gap: 5.0 },
  },
};
