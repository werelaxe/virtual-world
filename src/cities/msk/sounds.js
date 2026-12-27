/**
 * What sounds in Moscow and nowhere else (docs/style-msk/life.md §11). No gun, no horns, no spoken lines of its own yet;
 * church bells (§11.5: Saturday 16:45 and 17:00, Sunday 08:40, 09:30, 11:30) wait for the churches and an hour table of their own.
 * What the keys mean: docs/design/scale.md §4.
 */
export default Object.freeze({
  /**
   * The clock of the Spasskaya tower: a run down the small bells once for every quarter, four runs and then the strokes at the
   * hour (§11.5); the belfry stands between 41 and 52 m (landmarks-kremlin.md §2.2). The anthem and «Славься» are not played:
   * the rights are not checked. Rung on our own synthesised bells; pitches and pace of `tune` are estimates [E].
   */
  chimes: Object.freeze({
    lat: 55.75254,
    lon: 37.6214,
    y: 46,
    landmark: 'spasskaya',
    tune: Object.freeze({
      bells: Object.freeze([1090, 970, 865, 820, 730, 650, 580, 545]),
      runs: Object.freeze([Object.freeze([0, 1, 2, 3, 4, 5, 6, 7])]),
      note: 0.28,
      rest: 1.1,
      hour: 290,
      stroke: 3,
    }),
    /** Clear to 350 m, faint to 900 m: a little softer than the bells of the fortress, which carry over open water. */
    gain: 0.7,
    reach: 1100,
  }),
  /** Orthodox Easter Sunday as a day of the year (2026: 12 April). */
  easterDay: 102,
  /** Tverskaya, Novy Arbat and the Garden Ring, eight lanes and more, are louder than Nevsky [E]. */
  main: Object.freeze({ name: /^(Тверская улица|улица Новый Арбат|Садовая-\S+ улица|(Новинский|Смоленский|Зубовский) бульвар|улица (Крымский|Земляной) Вал)$/, level: 76 }),
});
