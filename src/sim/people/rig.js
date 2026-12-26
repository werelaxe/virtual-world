/**
 * Dimensions shared by the figure shader (render.js), the things people ride or carry (gear.js) and the code
 * that places both (riders.js, scenes.js): where the saddle, the pedals and the handlebars are, which acts the
 * hands have. Pure data, no imports: workers and node tests use it too.
 *
 * Frames: the rider's own (x right, y up from the ground under the vehicle, z back; forward is -z), metres.
 */

/** A city bicycle on 28" wheels. */
export const BIKE = {
  wheelR: 0.35,
  rearZ: 0.5,
  frontZ: -0.58,
  /** Bottom bracket. */
  bbY: 0.29,
  bbZ: 0.06,
  crank: 0.17,
  /** Pedal centre from the middle. */
  pedalX: 0.11,
  saddleY: 0.91,
  saddleZ: 0.27,
  /** Grips. */
  barY: 1.05,
  barZ: -0.36,
  barHalf: 0.26,
  length: 1.8,
  width: 0.6,
};

/** A rental electric kick scooter: deck 1.1 m with the wheels, stem 1.2 m (life.md 6.5). */
export const SCOOTER = {
  wheelR: 0.125,
  rearZ: 0.5,
  frontZ: -0.56,
  deckY: 0.17,
  deckZ0: -0.34,
  deckZ1: 0.42,
  deckHalf: 0.085,
  barY: 1.2,
  barZ: -0.42,
  barHalf: 0.24,
  length: 1.15,
  width: 0.5,
};

/**
 * Whole-body poses and acts of the hands, carried by the sitting channel of a figure (look.js `LAYOUT.SIT`):
 * 0..1 sitting on a seat, 1..2 on a low seat (1 a chair, 2 the ground: a step, a kerb, a landing), then
 * `ACT.x + fraction`. For BIKE and SCOOTER the fraction (0..0.9) puts the left foot down; for the acts of the
 * hands it is the sitting weight (a drummer on a stool: `ACT.DRUM + 0.98`). An arm takes part in an act when its
 * arm code is `ARM.ACT`; a rider's swinging arms hold the bars.
 */
export const ACT = {
  BIKE: 3,
  SCOOTER: 5,
  GUITAR: 7,
  VIOLIN: 8,
  SAX: 9,
  ACCORDION: 10,
  ROD: 11,
  PHONE_UP: 12,
  LEAD: 13,
  BOUQUET: 14,
  DRUM: 15,
  FIRE: 16,
  BRASS: 17,
  FLUTE: 18,
  /** Walking beside a bicycle, both hands on its bars: it stands `PUSH_X` to the right (riders.js). */
  PUSH: 19,
  /**
   * Letting a dove go: DOVE .. DOVE + DOVE_UP, the hands from the sides (0) to the breast, where they hold the bird
   * (DOVE_HOLD), and up over the head (DOVE_UP). Whole numbers: the fraction of an act is the sitting weight.
   */
  DOVE: 20,
  /** The reins of a carriage in both hands, over the lap; the wheel of a bus, the controller of a tram (beyond the doves). */
  REINS: 62,
  WHEEL: 63,
};
export const PUSH_X = 0.37;
export const DOVE_HOLD = 12;
export const DOVE_UP = 40;

/** The sitting-channel value of a low seat `h` metres above the feet (0.45 and more is a chair). */
export function lowSeat(h) {
  return 1 + Math.min(Math.max(1 - h / 0.45, 0.02), 1);
}

/** The sitting weight (0..1) a sitting-channel value stands for (the shader's `pedSitOf`). */
export function sitWeight(v) {
  if (v <= 2.5) return Math.min(v, 1);
  if (v >= 6.5) return Math.min(((v + 0.001) % 1) * 1.03, 1);
  return 0;
}

/**
 * How far the hips of a figure `k` = height / 1.75 are below their standing height for a sitting-channel
 * value: a thing made for a standing figure (an instrument on the chest) is lowered by this for a sitting one.
 */
export function hipDrop(v, k) {
  const stand = 0.915 * k;
  if (v > 1.0001 && v <= 2.5) return stand - (0.45 * (2 - Math.min(v, 2)) + 0.075 * k);
  return sitWeight(v) * (stand - (0.45 + 0.06 * k));
}
