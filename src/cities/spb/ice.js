/**
 * Ice calendar of Saint Petersburg (docs/style/life.md 8.6): the canals freeze from the middle of November,
 * the Neva by the first days of December; navigation opens on the Neva on April 10 and on the canals on
 * April 20. Read through the city module: `theCity().ice` (../index.js).
 */

/** Day of the year when the first ice appears (November 15). */
const ICE_FIRST_DAY = 319;
/** Day when everything is frozen (December 11). */
const ICE_FULL_DAY = 345;
/** Day when the break-up begins (March 31). */
const ICE_BREAK_DAY = 90;
/** Day when the last ice is gone (April 20). */
const ICE_GONE_DAY = 110;

export default { first: ICE_FIRST_DAY, full: ICE_FULL_DAY, breakUp: ICE_BREAK_DAY, gone: ICE_GONE_DAY, most: 1 };
