/**
 * Other stances of the standing lion than the one of the kit (cat.js): the tables of a pose under a name of their own,
 * chosen by the option `seat` of a recipe. Measured on photographs in units of `u`, the height of the withers.
 *
 * - `standLow`: the lions of the Lobanov-Rostovsky house (a photograph square to the flank of one of them): the straight
 *   foreleg stands under the shoulder, the other reaches far out to a small ball, the head hangs at the height of the
 *   back, the breast is broad and bare, the back almost level.
 */
import { TRUNK, LEGS, TAIL, CROWN } from '../../src/world/landmark/kit/beast/cat.js';

TRUNK.standLow = {
  st: [
    [0.76, -0.7, 0.04, 0.04, 0.04], [0.77, -0.64, 0.14, 0.135, 0.15], [0.78, -0.5, 0.2, 0.175, 0.23], [0.79, -0.29, 0.185, 0.155, 0.185],
    [0.785, -0.07, 0.205, 0.165, 0.25], [0.775, 0.11, 0.225, 0.195, 0.3], [0.765, 0.24, 0.225, 0.22, 0.31], [0.77, 0.34, 0.195, 0.215, 0.27],
    [0.8, 0.44, 0.165, 0.19, 0.22], [0.84, 0.54, 0.15, 0.165, 0.18], [0.88, 0.65, 0.14, 0.15, 0.15],
  ],
  head: [0.2, 0.93], pitch: 20,
};
LEGS.standLow = {
  F: [[0.12, 0.87, 0.18], [0.19, 0.69, 0.36], [0.19, 0.5, 0.14], [0.185, 0.2, 0.16], [0.185, 0.09, 0.16]],
  Fball: [[0.12, 0.87, 0.2], [0.19, 0.69, 0.4], [0.19, 0.54, 0.31], [0.185, 0.37, 0.55], [0.18, 0.345, 0.63]],
  ball: [0.18, 0.145, 0.67, 0.145],
  H: [[0.13, 0.81, -0.48], [0.2, 0.53, -0.29], [0.185, 0.3, -0.62], [0.185, 0.09, -0.51]],
};
TAIL.standLow = [[0, 0.86, -0.67], [0.02, 0.8, -0.77], [0.04, 0.56, -0.84], [0.06, 0.31, -0.84], [0.1, 0.11, -0.76], [0.15, 0.06, -0.62]];
CROWN.standLow = 1.2;
