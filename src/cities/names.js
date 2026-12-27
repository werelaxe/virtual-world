/** Street names as the tables of the cities compare them: lower case, `ё` as `е`, single spaces. */
export const normName = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
