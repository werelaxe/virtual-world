/**
 * The weather of Moscow through the year, station ВДНХ, norm 1991-2020 (docs/style-msk/life.md §9.5 and its source S:CL,
 * «Климат Москвы»). Temperatures, days with precipitation, hours of sunshine, depth of snow and wind are from there.
 * `monthly` is an estimate fitted to them: clear and broken cloud give the hours of sunshine, the kinds of precipitation the
 * days with rain and with snow and the millimetres, and in summer the short showers with thunder that the document asks for.
 */
export default Object.freeze({
  /**
   * Which of the possible years with these numbers is played (the seed of the calendar). This one has sun at the start of the walk
   * (21 June, 13:00) and on the quick dates of days.js: 10 May, 5 October; 15 February clears up after noon.
   */
  year: 273,
  /** Share of each state by month, percent, January..December; every column sums to 100 [E]. */
  monthly: Object.freeze({
    clear: Object.freeze([9, 15, 23, 30, 31, 30, 33, 29, 25, 13, 5, 2]),
    broken: Object.freeze([11, 17, 29, 36, 43, 46, 46, 41, 34, 25, 14, 8]),
    overcast: Object.freeze([57, 50, 33, 23, 16, 13, 10, 18, 24, 40, 55, 64]),
    fog: Object.freeze([2, 2, 2, 1, 1, 1, 1, 2, 3, 3, 3, 2]),
    drizzle: Object.freeze([2, 1, 3, 4, 2, 2, 1, 2, 6, 9, 8, 5]),
    rain: Object.freeze([0, 0, 1, 5, 5, 4, 4, 5, 8, 9, 3, 0]),
    shower: Object.freeze([0, 0, 0, 0, 2, 4, 5, 3, 0, 0, 0, 0]),
    snow: Object.freeze([19, 15, 9, 1, 0, 0, 0, 0, 0, 1, 12, 19]),
  }),
  /** Days with precipitation by month (221 in a year). */
  precipDays: Object.freeze([26, 21, 20, 16, 12, 14, 14, 14, 16, 19, 24, 27]),
  /** Hours of sunshine by month (2001-2011) over the hours of daylight, percent. For checking. */
  sunshineShare: Object.freeze([15, 24, 39, 50, 55, 57, 62, 52, 45, 27, 13, 6]),
  /** Mean air temperature by month, °C. */
  tempMean: Object.freeze([-6.2, -5.9, -0.7, 6.9, 13.6, 17.3, 19.7, 17.6, 11.9, 5.8, -0.5, -4.4]),
  /** Half the mean daily range by month, °C (mean day maximum minus mean night minimum). */
  tempSwing: Object.freeze([2.4, 2.9, 3.6, 4.7, 5.45, 5.1, 4.95, 4.85, 4.2, 2.95, 2.0, 2.1]),
  /** Mean snow depth by month, cm, in the open. For checking. */
  snowDepth: Object.freeze([26, 35, 29, 2, 0, 0, 0, 0, 0, 0, 3, 13]),
  /** 2.3 m/s over the year against the 2.75 of the calendar's own distribution. */
  wind: 0.84,
});
