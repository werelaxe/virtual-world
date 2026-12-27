/** The birds and the small animals of Saint Petersburg that have a place of their own (docs/style/life.md §7). Shapes: docs/design/scale.md §4. */
export const birds = Object.freeze({
  /**
   * The noon gun (life.md 11.5): where it fires. Every pigeon flock, and gulls and crows on perches,
   * within `range` metres take off when the sound arrives (12:00:00 + distance / 340 s).
   */
  gun: Object.freeze({ lat: 59.9488, lon: 30.317, range: 1500 }),

  /**
   * Feeding spots by monuments that the tile data does not carry as `memorial` props because they are hand-built
   * landmarks (life.md 7.1: pigeons gather "around every memorial statue", "80–200 on big squares"). Each one is
   * a pigeon group like those of the tiles: centre, radius of its patch (metres), number of birds at full density.
   */
  feeding: Object.freeze([
    // Palace Square: south-east of the Alexander Column, between the column and the arch of the General Staff
    Object.freeze({ lat: 59.93889, lon: 30.31599, r: 8, n: 40 }),
  ]),

  /**
   * Winter roosts of the crows (life.md 7.1: "from October to March they gather at dusk, wheeling and calling for
   * 20–30 min before dropping into park trees"): the densest stands of tall trees of the big gardens, found in the
   * baked props with tools/dump_area.py (mean tree height 17–20 m). `r` radius of the wheeling flock, metres.
   */
  roosts: Object.freeze([
    Object.freeze({ lat: 59.944, lon: 30.3357, r: 70 }), // Летний сад
    Object.freeze({ lat: 59.94, lon: 30.3335, r: 60 }), // Михайловский сад
    Object.freeze({ lat: 59.9455, lon: 30.3722, r: 70 }), // Таврический сад
    Object.freeze({ lat: 59.936, lon: 30.3065, r: 50 }), // Александровский сад
  ]),

  /**
   * The easter egg with a source (life.md 7.1, [S:DPB]): one mandarin drake among the mallards of the Лебяжья
   * канавка. A point on the canal (checked in the baked water, which names it) and a pattern for the water's name.
   */
  mandarin: Object.freeze({ lat: 59.9449, lon: 30.3333, water: /Лебяжья/ }),

  /** Gulls the whole year, on the roofs too: the voice of the city. */
  gulls: Object.freeze({ share: 1, days: null, roofs: true }),
  crows: 1,
  /** 15 May .. 15 August. */
  swifts: Object.freeze([135, 227]),
});

/**
 * City-specific places of the small animals (life.md §7.3).
 *
 * - `hermitage`: the Hermitage cats. At most 50 live in the cellars of the Winter Palace; in summer they spend
 *   their time on the lawns and in the courtyards. 2-5 lie in the Great Courtyard and along the foot of the palace
 *   walls on dry days from May to September, 0-1 otherwise.
 * - `bronze`: the two small bronze cats of Малая Садовая, Елисей (on the ledge over the ground floor of No. 8,
 *   the corner of Nevsky) and Василиса (on the ledge of the second floor of No. 3, across the street), facing
 *   each other. `y` is the ledge height above the pavement when the facade plan cannot tell (belt A), `face` the
 *   compass bearing the cat looks along (degrees).
 */
export const animals = Object.freeze({
  hermitage: { lat: 59.94055, lon: 30.31375, r: 70, summer: [5, 9], cats: [2, 5], other: [0, 1] },
  bronze: [
    { id: 'elisey', name: 'Елисей', lat: 59.93437, lon: 30.33781, y: 4.6, face: 270, belt: true },
    { id: 'vasilisa', name: 'Василиса', lat: 59.9345, lon: 30.33757, y: 8.4, face: 90, belt: false },
  ],
});
