/**
 * Where the scenes of the street stand in Saint Petersburg (docs/style/life.md 6.5, landmarks.md): the musicians' spots,
 * the artists' and the traders' rows, the queues, the wedding parties, the colonnade steps.
 *
 * Points are planar metres (e, n) = (east, north) from the city origin, as in the data files; they were read
 * off the baked ground of the bake of 2026-12 (pavement, squares, water) and are checked again at run time: a
 * spot that is not free ground then is skipped, and `tests/people.scenes.test.js` fails when a re-bake moves
 * the ground from under one. A point is a nominal place: the scene looks for free ground within `find` metres.
 *
 * Directions are (e, n) vectors: `face` is where the thing looks (towards the passers-by), `dir` the way a row
 * or a queue runs.
 */

/** @typedef {{id: string, at: number[], find?: number, face?: number[], acts?: string, crowd?: number[], band?: number, lawn?: boolean}} MusicSite */

export default {
  /**
   * Musicians (life.md 6.5 "street musicians"): `acts` the instruments heard there (g guitar, v violin,
   * s saxophone, a accordion, d two violins, q a brass quartet), `crowd` the listeners at the peak, `band` the hour from which a band with a
   * drummer plays instead (Palace Square in the evening: a circle of 30-150).
   */
  music: [
    { id: 'arch', at: [40, -113], find: 6, acts: 'qvsqg', crowd: [6, 22] },
    { id: 'palace', at: [30, -26], find: 8, acts: 'gv', crowd: [6, 14], band: 18, bandCrowd: [30, 150] },
    { id: 'msad', at: [1212, -482], find: 8, acts: 'gsa', crowd: [5, 12] },
    { id: 'mkon', at: [439, -235], find: 8, acts: 'vgda', crowd: [4, 10] },
    { id: 'singer', at: [592, -346], find: 6, acts: 'sv', crowd: [2, 6] },
    { id: 'italian', at: [662, -160], find: 6, acts: 'ga', crowd: [3, 8] },
    // among the visitors on the canal bank before the Church of the Saviour (life.md 6.5; the place on the bank is an estimate)
    { id: 'saviour', at: [702, 62], find: 8, acts: 'gv', crowd: [3, 8] },
    { id: 'anichkov', at: [1502, -655], find: 8, acts: 'sv', crowd: [3, 8] },
    // (the open slabs by the southern rostral column; not beside the wedding parties; `fire` a fire show after dark)
    { id: 'strelka', at: [-479, 500], find: 8, acts: 'gs', crowd: [5, 12], fire: [10, 60], notWithWeddings: true },
    { id: 'beach', at: [-15, 1054], find: 12, acts: 'g', crowd: [3, 8], lawn: true },
  ],
  /** Street artists (portraits, caricatures, views): rows of easels; `n` how many at the peak. */
  art: [
    { id: 'catherine', at: [716, -418], dir: [0.962, -0.272], len: 31, face: [-0.272, -0.962], n: [6, 15] },
    { id: 'ostrovsky', at: [1146, -570], dir: [1, 0], len: 36, face: [0, 1], n: [3, 6] },
    { id: 'saviour', at: [764, 100], dir: [0, 1], len: 26, face: [-1, 0], n: [3, 6] },
  ],
  /** Souvenir stalls: rows; `n` how many at the peak (15-30 between the square and the canal bank). */
  stalls: [
    { id: 'saviour-canal', at: [718, 146.5], dir: [0, 1], len: 7, face: [1, 0], n: [2, 3] },
    { id: 'saviour-canal-n', at: [718, 162.5], dir: [0, 1], len: 7, face: [1, 0], n: [2, 3] },
    { id: 'saviour-north', at: [706, 158], dir: [1, 0], len: 64, face: [0, -1], n: [6, 14] },
    { id: 'konyushennaya', at: [588, 166.6], dir: [1, 0], len: 32, face: [0, -1], n: [3, 6] },
    { id: 'konyushennaya-w', at: [546, 166.4], dir: [1, 0], len: 14, face: [0, -1], n: [1, 3] },
  ],
  /**
   * Queues: `at` the head (the door, the kiosk), `dir` the way the line runs from it, `n` the people at the
   * peak (life.md 6.5), `shut` the weekday the museum is closed (0 Monday), `hours` when people queue.
   */
  queues: [
    { id: 'hermitage', at: [-55.4, 74.2], dir: [-0.807, -0.59], n: [50, 300], shut: 0, hours: [10.5, 17] },
    // ... and through the gates, across the Great Courtyard: from the doors in the middle of its Neva side, along the
    // front and folded back beside itself
    { id: 'hermitage-yard', at: [-141, 187.4], dir: [-0.807, -0.59], n: [30, 160], shut: 0, hours: [10.5, 17] },
    { id: 'kunstkamera', at: [-606, 292], dir: [-0.55, -0.83], n: [30, 100], shut: 0, hours: [10.5, 17] },
    { id: 'isaac', at: [-471, -546], dir: [0.7, 0.7], n: [20, 60], shut: 2, hours: [10.5, 17] },
    // (the museum lets the last visitors in at 17:30, life.md 6.5)
    // (the ticket office is the pavilion on the north side of the church: `shop=ticket` of OpenStreetMap at e 729, n 141, a building of
    // 9 x 7 m. Where its window is and how the line runs are estimates: from the paving before the pavilion along the church's fence, round
    // the apse; `path` the line's course, planar, in place of one straight `dir`)
    {
      id: 'saviour',
      at: [734.5, 148.2],
      // (`dir`: from the pavilion's wall to the head: who has paid goes that way)
      dir: [0.28, 0.96],
      path: [[734.5, 148.2], [742, 146.2], [750.5, 143.7], [753, 143], [759.6, 139], [765.4, 133.2], [769.7, 126], [772.1, 118], [772.6, 110], [771, 102]],
      n: [20, 50],
      shut: 2,
      hours: [10.5, 17.5],
    },
  ],
  /**
   * Where visitors gather before a sight (life.md 6.5 "tour group", "photographer and subject"): `at` the middle of the ground they stand on,
   * `r` metres round it, `look` the point they look at and photograph, `groups` guided groups in a half circle round their guide at the peak,
   * `pairs` one posing with the back to the sight and one taking the picture, `hours`. The places are estimates: the canal bank south of the
   * Church of the Saviour, from where the whole church is seen, the paving under its south wall and the walk round the apse.
   */
  gatherings: [
    { id: 'saviour-bank', at: [694, 50], r: 14, look: [728, 116], groups: [1, 2], pairs: [2, 5], hours: [9, 22] },
    { id: 'saviour-south', at: [724, 76], r: 12, look: [728, 112], groups: [0, 1], pairs: [1, 3], hours: [9, 22] },
    { id: 'saviour-apse', at: [776, 114], r: 10, look: [742, 116], groups: [1, 1], pairs: [1, 3], hours: [9, 22] },
  ],
  /** Cafes with a queue out of the door, by name (the doughnut cafe of Bolshaya Konyushennaya 25). */
  queueNames: [{ match: 'пышечная', near: [400, -260], within: 400, n: [10, 30], hours: [10, 19] }],
  /**
   * Wedding parties (Fridays and Saturdays 12-18): `spots` where a couple stands, `back` what is behind them
   * in the photograph (a point), `parties` how many at once at the peak, `cars` where their limousines and sedans
   * stand: at the right-hand kerb of the street next to `at`, `n` of them (sim/traffic/parked.js `weddingRow`).
   */
  weddings: [
    {
      id: 'strelka',
      parties: [2, 5],
      spots: [
        { at: [-469, 517], back: [-452, 570] },
        { at: [-478, 494], back: [-440, 560] },
        { at: [-486, 488], back: [-300, 430] },
        { at: [-505, 546], back: [-380, 700] },
        { at: [-512, 500], back: [-498, 458] },
      ],
      cars: [{ id: 'strelka', at: [-522, 502], n: 4 }, { id: 'strelka-s', at: [-509, 436], n: 1 }],
    },
    { id: 'horseman', parties: [1, 2], spots: [{ at: [-770, -268], back: [-757, -293] }, { at: [-745, -276], back: [-757, -293] }], cars: [{ id: 'horseman', at: [-770, -262], n: 4 }] },
    // the Palace Embankment by the Hermitage pier with the fortress over the water; the railings of the Summer Garden
    { id: 'palace-emb', parties: [1, 1], spots: [{ at: [-96, 330], back: [-15, 1250] }], cars: [{ id: 'palace-emb', at: [-92, 318], n: 3 }] },
    { id: 'summer-garden', parties: [1, 1], spots: [{ at: [1078, 937], back: [1086, 918] }, { at: [1096, 944], back: [1104, 925] }], cars: [{ id: 'summer-garden', at: [1066, 931], n: 3 }] },
  ],
  /**
   * People sitting on the steps of a colonnade: rays from `at` over the built ground find the foot of the
   * stairs; `arc` compass degrees, `rise` and `run` of a step (the model's), `steps` how many of them.
   */
  steps: [{ id: 'kazan', at: [512, -470], arc: [95, 265], reach: [12, 70], n: [20, 60], rise: 0.1875, run: 0.34, steps: 8 }],
  /**
   * Banks where people sit side by side on the granite over the water, more than along the ordinary parapet
   * (life.md 6.5 "people sitting": the semicircle of the Strelka, 30-80 on a warm evening): every parapet
   * within `r` of `at`.
   */
  ledges: [{ id: 'strelka', at: [-505, 552], r: 100, n: [30, 80] }],
  /**
   * Boat-trip barkers (life.md 6.5): every corner of the three bridges of Nevsky (Зелёный over the Moika,
   * Казанский over the Griboyedov Canal, Аничков over the Fontanka). `at` the corner, `face` away from the
   * water: the ticket booth stands with its back to the parapet, the barkers in front of it.
   */
  barkers: [
    { id: 'green-ws', at: [194, -328], face: [-0.97, 0.245] },
    { id: 'green-wn', at: [207, -296], face: [-0.97, 0.245] },
    { id: 'green-es', at: [230, -337], face: [0.97, -0.245] },
    { id: 'green-en', at: [235, -304], face: [0.97, -0.245] },
    { id: 'kazan-ws', at: [576, -423], face: [-0.97, 0.245] },
    { id: 'kazan-wn', at: [584, -391], face: [-0.97, 0.245] },
    { id: 'kazan-es', at: [598.5, -429], face: [0.97, -0.245] },
    { id: 'kazan-en', at: [611, -395], face: [0.97, -0.245] },
    { id: 'anichkov-ws', at: [1505, -653], face: [-0.97, 0.245] },
    { id: 'anichkov-wn', at: [1513, -620], face: [-0.97, 0.245] },
    { id: 'anichkov-es', at: [1574, -670], face: [0.97, -0.245] },
    { id: 'anichkov-en', at: [1592, -638], face: [0.97, -0.245] },
  ],
  /**
   * People in plush costumes (life.md 6.5: Nevsky corners, Palace Square, one per 400 m of the first part of
   * Nevsky): `face` towards the people coming.
   */
  plush: [
    { id: 'nevsky-moika', at: [304, -321], face: [-0.97, 0.245] },
    { id: 'nevsky-kazan', at: [686, -446], face: [0.97, -0.245] },
    { id: 'nevsky-gostiny', at: [1003, -497], face: [-0.97, 0.245] },
    { id: 'nevsky-catherine', at: [1268, -593], face: [0.97, -0.245] },
    { id: 'nevsky-fontanka', at: [1711, -676], face: [-0.97, 0.245] },
    { id: 'palace-arch', at: [44, -92], face: [0, 1] },
    { id: 'palace-column', at: [2, -12], face: [0.7, -0.7] },
  ],
  /**
   * "Peter I" and "Catherine II", a pair at each place, their backs to the monument (life.md 6.5: 2-4 pairs on
   * Palace Square, by the Kutuzov monument at the Kazan Cathedral, at St Isaac's, at the Bronze Horseman; two pairs at the
   * Church of the Saviour, one on the canal side and one behind it on the square: where exactly they stand is an estimate).
   */
  costumes: [
    { id: 'palace-1', at: [23, -24], face: [0.5, -0.85] },
    { id: 'palace-2', at: [-27, -24], face: [-0.5, -0.85] },
    { id: 'palace-3', at: [14, -72], face: [0.3, -0.95] },
    { id: 'kazan', at: [571, -440], face: [0.245, 0.97] },
    { id: 'saviour-canal', at: [713, 79], face: [-0.4, -0.92] }, // (on the walk, south of the fence round the church's lawn)
    { id: 'saviour-square', at: [744, 146], face: [0.4, 0.92] },
    { id: 'isaac', at: [-536, -617], face: [0, -1] },
    { id: 'horseman', at: [-785, -272], face: [-0.8, 0.6] },
  ],
  /** Dove handlers (life.md 6.5: Palace Square, Kazan Cathedral; 1-2 a place). */
  doves: [
    { id: 'palace-1', at: [48, -38], face: [-1, 0] },
    { id: 'palace-2', at: [-12, -58], face: [0.6, 0.8] },
    { id: 'kazan-1', at: [548, -412], face: [0.245, 0.97] },
    { id: 'kazan-2', at: [520, -404], face: [0.245, 0.97] },
  ],
  /**
   * Lawns where friends sit in circles on warm evenings (life.md 6.5 "people sitting"): `box` (e0, n0, e1, n1)
   * round the grass, `p` the share of its 24 m cells that hold a circle at the peak.
   */
  lawns: [
    { id: 'mars', box: [690, 395, 965, 725], p: 0.5 },
    { id: 'new-holland', box: [-1530, -1040, -1370, -950], p: 0.6 },
  ],
  /** The bridges whose raising people come to watch (the others draw a handful). */
  watch: { 'Дворцовый мост': 1, 'Троицкий мост': 0.45, 'Биржевой мост': 0.2, 'Благовещенский мост': 0.3, 'Литейный мост': 0.2 },
};
