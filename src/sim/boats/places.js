/**
 * Where boats go in each city: routes (as waypoints on the water), landings and moored ships.
 * Saint Petersburg follows life.md 8.2 (routes and schedules), 8.3 (traffic per waterway), 8.5 (ships that do
 * not move) and street.md 7.4 (landings at the descents). Positions are lat/lon; they are snapped to the
 * water graph at run time. DOM-free.
 *
 * A route waypoint: `[lat, lon, name?, flags?]` where `name` restricts the snap to edges of that waterway and
 * flags `'turn'` makes the route turn round there (open water only).
 */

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
        id: 'classic-back',
        label: 'Реки и каналы: Мойка, Зимняя канавка, Нева, Фонтанка',
        closed: true,
        points: [
          [59.9290, 30.3330, 'Фонтанка'],
          [59.9175, 30.3040, 'Фонтанка'],
          [59.9245, 30.2967, 'Крюков канал'],
          [59.9318, 30.3060, 'Мойка'],
          [59.9402, 30.3193, 'Мойка'],
          [59.9418, 30.3180, 'Зимняя канавка'],
          [59.9493, 30.3290, 'Нева'],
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
        types: ['neva', 'banquet', 'fontanka', 'taxi', 'rib', 'launch', 'tug'],
        typeWeights: [5, 1, 3, 2, 2, 1, 0.6],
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
        types: ['neva', 'banquet', 'fontanka', 'taxi', 'rib', 'launch', 'tug'],
        typeWeights: [5, 1, 3, 2, 2, 1, 1],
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
      [59.9406, 30.3209, 'Мойка', 'Причал «Мойка, 12»', 'canal'],
      [59.9355, 30.3260, 'канал Грибоедова', 'Причал у Казанского моста', 'canal'],
      [59.9410, 30.3265, 'Мойка', 'Причал «Конюшенное ведомство»', 'canal'],
      [59.9394, 30.3045, 'Большая Нева', 'Дворцовая пристань', 'neva'],
      [59.9368, 30.3016, 'Большая Нева', 'Сенатская пристань', 'neva'],
      [59.9337, 30.2898, 'Большая Нева', 'Английская набережная', 'neva'],
      [59.9419, 30.3152, 'Нева', 'Дворцовая набережная', 'neva'],
    ],
    /**
     * Moored ships (life.md 8.5): `{ type, lat, lon, heading?, months?, label }`. Heading: compass degrees of
     * the bow; omitted: along the bank. `months`: 1-based months when the ship is there (default all year).
     */
    moored: [
      { type: 'frigate', lat: 59.9467, lon: 30.3110, label: 'Фрегат-ресторан у Мытнинской набережной' },
      { type: 'restaurant', lat: 59.9518, lon: 30.3240, label: 'Плавучий ресторан' },
      { type: 'restaurant', lat: 59.9440, lon: 30.2950, label: 'Дебаркадер у Университетской набережной' },
      { type: 'cruise', lat: 59.9326, lon: 30.2850, months: [5, 6, 7, 8, 9], label: 'Речной круизный теплоход' },
    ],
    /** The night flotilla before Palace Bridge opens (life.md 10.4, 8.4). */
    flotilla: { bridge: 'Дворцовый мост', lat: 59.9411, lon: 30.3082 },
    /**
     * The pier of the hydrofoils to Peterhof (life.md 8.1, 8.2), at the wall of the Palace Embankment. `gap`: the
     * water between the wall and the foils, metres, where the pontoon floats.
     */
    meteor: { pier: [59.9424, 30.3165], water: 'Нева', gap: 5.3 },
  },
};
