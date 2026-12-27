/**
 * Fireworks over the Neva: when, from where, and the fires on the Rostral Columns. The facts and their sources are in
 * docs/style/life.md 10.3 and 10.6; `[E]` marks what no source gives.
 *
 * `day` is the day of the year (365 days; the game's calendar is 2026), `at` the hour of the first shell, `minutes` the
 * length. `guns`: seconds between the volleys of the field guns that stand by the mortars, with a burst of shells to
 * each volley; without it the show runs as fireworks do, in passages (src/world/fireworks/show.js).
 */
export default {
  /** What the setting says of them. */
  about: 'Фейерверк над Невой: 1 января после полуночи, 27 января, 9 мая и в День ВМФ',
  /** The beach under the wall of the Peter and Paul Fortress: sand in the baked ground. Planar metres. */
  place: { e: -62, n: 1010 },
  /** The mortars stand in a line along the water, so many metres to each side. */
  spread: 75,
  /** For the notice before a show: across the river from the beach. */
  from: 'с Дворцовой набережной',

  shows: [
    // the game's own liberty [E]: the city has had no New Year fireworks since the show for the night to 2024 was called
    // off; before that they were fired from this beach, at three in the morning
    { id: 'new-year', name: 'Новогодний фейерверк', day: 1, at: 5 / 60, minutes: 10 },
    // 21:00, twelve D-44 guns, thirty volleys (Fontanka, 27.01.2025; dp.ru, 28.01.2023); a volley every 20 s [E]
    { id: 'siege', name: 'Салют в честь снятия блокады', day: 27, at: 21, minutes: 10, guns: 20 },
    { id: 'victory', name: 'Праздничный салют', day: 129, at: 22, minutes: 10, guns: 20 },
    // the last Sunday of July
    { id: 'navy', name: 'Салют в честь Дня ВМФ', day: 207, at: 22, minutes: 10, guns: 20 },
  ],

  /**
   * Gas torches on the Rostral Columns: hours of the New Year's night and of Christmas from the city's announcement
   * (peterburg2.ru, 23.12.2026); the evenings of the other holidays are sourced as days (life.md 12), their hours are [E].
   */
  torches: {
    // the bowls on the two columns: planar metres and the height of the rim (landmarks/rostral-columns/plan.js)
    at: [
      { e: -598.81, n: 627.85, y: 31.9 },
      { e: -494.63, n: 453.46, y: 31.9 },
    ],
    height: 4,
    burn: [
      { day: 365, from: 23 + 55 / 60, to: 24 },
      { day: 1, from: 0, to: 20 / 60 },
      { day: 6, from: 23 + 55 / 60, to: 24 },
      { day: 7, from: 0, to: 3.5 },
      { day: 27, from: 19, to: 22.5 },
      { day: 129, from: 20, to: 23.5 },
      { day: 163, from: 21, to: 24 },
      { day: 207, from: 20, to: 23.5 },
    ],
  },
};
