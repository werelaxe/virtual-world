/**
 * Regions on the car plates of Moscow (docs/style-msk/life.md 3.3): 62 % of the city, 26 % of its region, 12 % from elsewhere
 * (the neighbours, [E]). Each code as often as it stands here, of 50.
 */
const many = (n, ...codes) => codes.flatMap((c) => Array(n).fill(c));

export default {
  regions: [
    ...many(4, '77', '177', '197', '777'), ...many(3, '97', '99', '199', '797', '799'),
    ...many(2, '50', '90', '150', '190', '750'), '250', '550', '790',
    '71', '40', '33', '69', '62', '67',
  ],
};
