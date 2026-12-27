/**
 * Ice calendar. One number drives the water shader; narrow water freezes at a lower value than the open river. The days are
 * the city's (`ice` of the city module; Petersburg: src/cities/spb/ice.js); a city without them has open water all winter.
 */
import { theCity } from '../../cities/index.js';

/**
 * Ice cover for a day of the year.
 * @param {number} day 1..365
 * @returns {number} 0 open water .. 1 midwinter
 */
export function iceForDay(day) {
  const c = theCity().ice;
  if (!c) return 0;
  const d = ((((Math.round(day) - 1) % 365) + 365) % 365) + 1;
  if (d >= c.full || d <= c.breakUp) return c.most;
  if (d >= c.first) return (c.most * (d - c.first)) / (c.full - c.first);
  if (d < c.gone) return c.most * (1 - (d - c.breakUp) / (c.gone - c.breakUp));
  return 0;
}
