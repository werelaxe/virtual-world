/**
 * The kerbs of Moscow (docs/style-msk/life.md 3.4: parking is paid and watched; street.md 2). Key `parking` of the city module
 * (../index.js says what the shared code asks). Where coaches and patrol cars stand is not known from any source yet: none are set.
 */
import { tierOf } from './streets.js';

export default {
  // the stations are mapped under their railway names: «Москва-Пассажирская-Казанская», «Москва-Рижская», «Москва-Бутырская»
  terminus: /вокзал|^Москва-(Пассажирская|Рижская|Бутырская)/i,
  // no car stands on the Garden Ring and the radial roads (street.md 2, R: 0 %; the names alone, as near as the centre)
  never: (name) => tierOf(name, 'primary', 0, 0) === 'R',
  // share of the kerb taken: A 0-15 %, C 80 % (of one side), D 60 %; B and V have the 40 % of the shared code
  share: { A: 0.08, C: 0.8, D: 0.6 },
};
