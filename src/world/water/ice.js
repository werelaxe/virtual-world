/**
 * Ice calendar of Saint Petersburg (docs/style/life.md 8.6): the canals freeze from the middle of November,
 * the Neva by the first days of December; navigation opens on the Neva on April 10 and on the canals on
 * April 20. One number drives the water shader; narrow water freezes at a lower value than the open river.
 */

/** Day of the year when the first ice appears (November 15). */
export const ICE_FIRST_DAY = 319;
/** Day when everything is frozen (December 11). */
export const ICE_FULL_DAY = 345;
/** Day when the break-up begins (March 31). */
export const ICE_BREAK_DAY = 90;
/** Day when the last ice is gone (April 20). */
export const ICE_GONE_DAY = 110;

/**
 * Ice cover for a day of the year.
 * @param {number} day 1..365
 * @returns {number} 0 open water .. 1 midwinter
 */
export function iceForDay(day) {
  const d = ((((Math.round(day) - 1) % 365) + 365) % 365) + 1;
  if (d >= ICE_FULL_DAY || d <= ICE_BREAK_DAY) return 1;
  if (d >= ICE_FIRST_DAY) return (d - ICE_FIRST_DAY) / (ICE_FULL_DAY - ICE_FIRST_DAY);
  if (d < ICE_GONE_DAY) return 1 - (d - ICE_BREAK_DAY) / (ICE_GONE_DAY - ICE_BREAK_DAY);
  return 0;
}
