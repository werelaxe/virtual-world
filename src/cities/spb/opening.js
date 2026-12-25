/**
 * The opening flight over Saint Petersburg (src/world/opening.js): from above the Neva off the Strelka, past the spire
 * of the Admiralty with the dome of Saint Isaac's beyond it, over the Alexander Garden and in from the west on
 * Palace Square, which is open on that side. Metres from the origin of the city (the Alexander Column). The
 * heights are checked against the baked roofs in tests/opening.test.js: the tower of the Admiralty stands at
 * about (-415, -165) and is 72 m high.
 */
export default {
  seconds: 8,
  /** Where the camera waits if the square is still loading: over the river. */
  hold: 0.26,
  /** Only for the start of the walk in the config; from any other place the camera comes down from behind. */
  near: { e: 20, n: -56, within: 40 },
  keys: [
    { e: -590, n: 500, h: 205, yaw: 155, pitch: -13 },
    { e: -566, n: 200, h: 148, yaw: 146, pitch: -11 },
    { e: -504, n: -95, h: 98, yaw: 116, pitch: -8 },
    { e: -400, n: -254, h: 68, yaw: 78, pitch: -6 },
    { e: -270, n: -226, h: 45, yaw: 58, pitch: -6 },
    { e: -140, n: -138, h: 22, yaw: 38, pitch: -4 },
    { e: -52, n: -88, h: 8, yaw: 16, pitch: -1 },
  ],
};
