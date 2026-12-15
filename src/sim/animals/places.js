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
export const PLACES = Object.freeze({
  spb: {
    hermitage: { lat: 59.94055, lon: 30.31375, r: 70, summer: [5, 9], cats: [2, 5], other: [0, 1] },
    bronze: [
      { id: 'elisey', name: 'Елисей', lat: 59.93437, lon: 30.33781, y: 4.6, face: 270, belt: true },
      { id: 'vasilisa', name: 'Василиса', lat: 59.9345, lon: 30.33757, y: 8.4, face: 90, belt: false },
    ],
  },
});
