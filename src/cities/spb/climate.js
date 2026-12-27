/**
 * The weather of Saint Petersburg through the year (docs/style/life.md §9.4, §9.5), read by
 * src/render/weather/calendar.js: `monthly` and `precipDays` build the year, `tempMean`, `tempSwing` give the temperature.
 * The other tables are for checking (tests/weather.test.js).
 */
export default Object.freeze({
  /**
   * Share of each state by month, percent, January..December. Every column sums to 100. The means over
   * Dec-Feb, Mar-May, Jun-Aug and Sep-Nov are exactly the table of §9.4; inside a season the months are tilted
   * by the sunshine hours and the precipitation days of §9.5 (February is far sunnier than December, the March
   * snow and the wet November snow are the "2 %" and "3 %" of their seasons, August and September carry the
   * fog over the water).
   */
  monthly: Object.freeze({
    clear: Object.freeze([6, 14, 17, 22, 27, 26, 26, 23, 16, 9, 5, 4]),
    broken: Object.freeze([10, 18, 24, 28, 32, 36, 35, 34, 27, 21, 12, 8]),
    overcast: Object.freeze([60, 51, 46, 38, 30, 28, 28, 28, 38, 48, 58, 63]),
    fog: Object.freeze([2, 2, 2, 2, 2, 1, 1, 4, 4, 3, 2, 2]),
    drizzle: Object.freeze([4, 2, 4, 5, 3, 3, 2, 4, 7, 10, 10, 6]),
    rain: Object.freeze([0, 0, 1, 5, 6, 3, 4, 5, 8, 8, 5, 0]),
    shower: Object.freeze([0, 0, 0, 0, 0, 3, 4, 2, 0, 0, 0, 0]),
    snow: Object.freeze([18, 13, 6, 0, 0, 0, 0, 0, 0, 1, 8, 17]),
  }),

  /** The table of §9.4 itself: percent by season (Dec-Feb, Mar-May, Jun-Aug, Sep-Nov). For the tests. */
  seasonal: Object.freeze({
    clear: [8, 22, 25, 10],
    broken: [12, 28, 35, 20],
    overcast: [58, 38, 28, 48],
    fog: [2, 2, 2, 3],
    drizzle: [4, 4, 3, 9],
    rain: [0, 4, 4, 7],
    shower: [0, 0, 3, 0],
    snow: [16, 2, 0, 3],
  }),

  /** Days with precipitation by month (§9.5, Pulkovo 2011-2020). */
  precipDays: Object.freeze([22, 17, 12, 13, 11, 12, 14, 13, 13, 15, 16, 21]),
  /** Share of daylight hours with direct sun by month, percent (§9.4, last paragraph). For checking. */
  sunshineShare: Object.freeze([10, 21, 34, 41, 49, 49, 48, 44, 34, 23, 12, 7]),
  /** Mean air temperature by month, °C (§9.5). */
  tempMean: Object.freeze([-4.8, -5.0, -1.0, 5.2, 11.5, 16.1, 19.1, 17.4, 12.4, 6.2, 0.9, -2.5]),
  /** Half the mean daily range by month, °C (§9.5: maximum minus minimum). */
  tempSwing: Object.freeze([2.35, 2.6, 3.15, 3.9, 4.55, 4.15, 4.0, 3.75, 3.25, 2.3, 1.85, 2.0]),
  /** Mean snow depth by month, cm (§9.5). The snow model is tuned towards it; for checking. */
  snowDepth: Object.freeze([25, 31, 30, 10, 0, 0, 0, 0, 0, 3, 11, 18]),
  /** Mean wind against the distribution of `windSpeed` in calendar.js (§9.6), which is that of this city. */
  wind: 1,
});
