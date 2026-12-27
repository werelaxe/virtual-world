/**
 * The weather of a city nobody has described: inland at 55° N, rounded between the tables of Petersburg and of Moscow [E].
 * What the tables mean: src/cities/spb/climate.js.
 */
export default Object.freeze({
  monthly: Object.freeze({
    clear: Object.freeze([8, 14, 20, 26, 29, 28, 30, 26, 20, 11, 5, 3]),
    broken: Object.freeze([10, 18, 26, 32, 38, 41, 40, 38, 31, 23, 13, 8]),
    overcast: Object.freeze([59, 50, 40, 29, 22, 20, 18, 23, 31, 43, 56, 63]),
    fog: Object.freeze([2, 2, 2, 2, 1, 1, 1, 2, 3, 3, 3, 2]),
    drizzle: Object.freeze([3, 2, 4, 5, 3, 2, 2, 3, 7, 10, 9, 6]),
    rain: Object.freeze([0, 0, 1, 5, 6, 4, 4, 5, 8, 9, 4, 0]),
    shower: Object.freeze([0, 0, 0, 0, 1, 4, 5, 3, 0, 0, 0, 0]),
    snow: Object.freeze([18, 14, 7, 1, 0, 0, 0, 0, 0, 1, 10, 18]),
  }),
  precipDays: Object.freeze([24, 19, 16, 14, 12, 13, 14, 13, 15, 17, 20, 24]),
  tempMean: Object.freeze([-5.5, -5.5, -0.5, 6, 12.5, 16.5, 19.5, 17.5, 12, 6, 0, -3.5]),
  tempSwing: Object.freeze([2.4, 2.8, 3.4, 4.3, 5, 4.6, 4.5, 4.3, 3.7, 2.6, 1.9, 2]),
  wind: 0.9,
});
