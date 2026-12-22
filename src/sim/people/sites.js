/**
 * Where the scenes of the street stand, per city (docs/style/life.md 6.5, landmarks.md): the musicians' spots,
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

export const SITES = {
  spb: {
    /**
     * Musicians (life.md 6.5 "street musicians"): `acts` the instruments heard there (g guitar, v violin,
     * s saxophone, a accordion), `crowd` the listeners at the peak, `band` the hour from which a band with a
     * drummer plays instead (Palace Square in the evening: a circle of 30-150).
     */
    music: [
      { id: 'arch', at: [40, -113], find: 6, acts: 'vsg', crowd: [4, 10] },
      { id: 'palace', at: [30, -26], find: 8, acts: 'gv', crowd: [6, 14], band: 18, bandCrowd: [30, 150] },
      { id: 'msad', at: [1212, -482], find: 8, acts: 'gsa', crowd: [5, 12] },
      { id: 'mkon', at: [439, -235], find: 8, acts: 'vga', crowd: [4, 10] },
      { id: 'singer', at: [592, -346], find: 6, acts: 'sv', crowd: [2, 6] },
      { id: 'italian', at: [662, -160], find: 6, acts: 'ga', crowd: [3, 8] },
      { id: 'anichkov', at: [1502, -655], find: 8, acts: 'sv', crowd: [3, 8] },
      { id: 'strelka', at: [-500, 520], find: 10, acts: 'gs', crowd: [5, 12] },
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
      { id: 'saviour-canal', at: [697, 140], dir: [0, 1], len: 32, face: [1, 0], n: [5, 9] },
      { id: 'saviour-north', at: [706, 158], dir: [1, 0], len: 64, face: [0, -1], n: [6, 14] },
      { id: 'konyushennaya', at: [588, 166.6], dir: [1, 0], len: 32, face: [0, -1], n: [3, 6] },
      { id: 'konyushennaya-w', at: [546, 166.4], dir: [1, 0], len: 14, face: [0, -1], n: [1, 3] },
    ],
    /**
     * Queues: `at` the head (the door, the kiosk), `dir` the way the line runs from it, `n` the people at the
     * peak (life.md 6.5), `shut` the weekday the museum is closed (0 Monday), `hours` when people queue.
     */
    queues: [
      { id: 'hermitage', at: [-85, 58], dir: [-0.82, -0.57], n: [50, 300], shut: 0, hours: [10.5, 17] },
      { id: 'kunstkamera', at: [-606, 292], dir: [-0.55, -0.83], n: [30, 100], shut: 0, hours: [10.5, 17] },
      { id: 'isaac', at: [-471, -546], dir: [0.7, 0.7], n: [20, 60], shut: 2, hours: [10.5, 17] },
      { id: 'saviour', at: [698, 122], dir: [0, -1], n: [20, 50], shut: 2, hours: [10.5, 17] },
    ],
    /** Cafes with a queue out of the door, by name (the doughnut cafe of Bolshaya Konyushennaya 25). */
    queueNames: [{ match: 'пышечная', near: [400, -260], within: 400, n: [10, 30], hours: [10, 19] }],
    /**
     * Wedding parties (Fridays and Saturdays 12-18): `spots` where a couple stands, `back` what is behind them
     * in the photograph (a point), `parties` how many at once at the peak.
     */
    weddings: [
      {
        id: 'strelka',
        parties: [2, 5],
        spots: [
          { at: [-492, 505], back: [-300, 505] },
          { at: [-500, 530], back: [-300, 600] },
          { at: [-486, 488], back: [-300, 430] },
          { at: [-505, 546], back: [-380, 700] },
          { at: [-512, 500], back: [-498, 458] },
        ],
      },
      { id: 'horseman', parties: [1, 2], spots: [{ at: [-770, -268], back: [-757, -293] }, { at: [-748, -266], back: [-757, -293] }] },
    ],
    /**
     * People sitting on the steps of a colonnade: rays from `at` over the built ground find the foot of the
     * stairs; `arc` compass degrees, `rise` and `run` of a step (the model's), `steps` how many of them.
     */
    steps: [{ id: 'kazan', at: [512, -470], arc: [95, 265], reach: [12, 70], n: [20, 60], rise: 0.1875, run: 0.34, steps: 8 }],
    /** The bridges whose raising people come to watch (the others draw a handful). */
    watch: { 'Дворцовый мост': 1, 'Троицкий мост': 0.45, 'Биржевой мост': 0.2, 'Благовещенский мост': 0.3, 'Литейный мост': 0.2 },
  },
};

/** The sites of a city (empty lists for a city without a table). */
export function sitesOf(cityId) {
  const s = SITES[cityId] || {};
  return {
    music: s.music || [],
    art: s.art || [],
    stalls: s.stalls || [],
    queues: s.queues || [],
    queueNames: s.queueNames || [],
    weddings: s.weddings || [],
    steps: s.steps || [],
    watch: s.watch || {},
  };
}
