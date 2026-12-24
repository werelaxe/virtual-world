/** The places of the sculpture on the Admiralty tower (metres, the frame of admiralty.js, x from the middle of the arch), shared with the tower. */
/** The lower cube: width, planes of the front and of the back wall counted outwards from the axis, the top of its cornice. */
export const CUBE = { cx: 0.1, w: 30.2, d: 23.7, front: 11.9, back: 11.8, top: 18 };
const mid = (CUBE.front - CUBE.back) / 2, hx = CUBE.w / 2 - 2.0, hz = CUBE.d / 2 - 2.0;
/** The plinths of the heroes are 1 m high. `[x, y, z, turn, who, mirrored]` */
export const HEROES = [[hx, CUBE.top + 1, mid + hz, 32, 'pyrrhus', false], [-hx, CUBE.top + 1, mid + hz, -32, 'ajax', false], [hx, CUBE.top + 1, mid - hz, 148, 'ajax', true], [-hx, CUBE.top + 1, mid - hz, -148, 'pyrrhus', true]];
/** The relief of the attic: floor and plane. */
export const RELIEF = { y: 18.95, z: 8.2 };
/** The statues over the 28 columns, clockwise from the left corner of the front; the top of their blocks. */
const S = 14.0, side = (f) => Array.from({ length: 7 }, (_, i) => f(-S / 2 + (S * i) / 7));
export const RING = {
  y: 23 + 9 + 2 + 0.55,
  places: [...side((t) => [t, S / 2]), ...side((t) => [S / 2, -t]), ...side((t) => [-t, -S / 2]), ...side((t) => [-S / 2, t])],
  /** Neighbours differ in outline: the torch, the hooded old man, the urn, the cup, the tall jar. */
  order: [['winter', false], ['water', false], ['fire', false], ['bacchus', false], ['isis', false], ['water', true], ['winter', true], ['fire', true], ['bacchus', true]],
};
