/**
 * Южный пакгауз Биржи — the South Warehouse of the Exchange (G. Lucchini, 1826–1832 [K]), since 1896 the
 * Zoological Museum, University Embankment 1–3. Dossier docs/style/landmarks.md §4.2 (University Embankment:
 * "long, low, pale grey-white classical block") and §3.11 (flanking buildings: "plain two-storey blocks with
 * Doric porticos ... pale yellow-grey `#DDD3B6` with white"). Drawn by the shared warehouse composer
 * (src/world/landmark/ext/neva-north/warehouse.js), like its twin `north-warehouse`.
 *
 * Fitted to OSM -19826133 (`zoological-museum.osm.json`, 200 × 101 m, 19.6 m): a V of two wings round a yard that
 * opens to the west. Fronts (compass direction they face):
 * - 60°, the 45 m end towards the Strelka and the south rostral column: the Doric portico [E: the dossier says
 *   "Doric porticos" without saying where; this end is the one the Strelka sees];
 * - 114°, the 95 m front along the Palace Bridge approach, between two risalits with pediments; the main
 *   entrance (OSM `entrance=main`) is in the middle of the north risalit, next to the portico end;
 * - 329°, the 93 m straight side across the square from the Exchange's flank, with one risalit and pediment;
 * - 205°, the 22 m end on the University Embankment; the curved south-west side towards the Kunstkamera.
 * Six OSM parts of 17.8 m step out of the walls (risalits): their 17.8 m is a pediment's apex (eaves 15.1 m +
 * 2.7 m) on the three outer fronts, a low hipped roof on the three yard ones.
 *
 * Local frame: origin = the centre of the OSM outline's box; +z = 60° (the Strelka end), +x = 330° (towards the
 * Exchange).
 */
import { warehouse, warehousePalette, warehouseCollision } from '../../../world/landmark/ext/neva-north/warehouse.js';

const ID = -19826133;

export const meta = {
  id: 'zoological-museum',
  name: 'Зоологический музей (Южный пакгауз Биржи)',
  replaces: [ID],
  at: { e: -627, n: 371 },
  facing: 60,
  ground: 'curb',
  radius: 112,
  height: 19.6,
  flood: { color: '#FFE6C4', strength: 0.8 },
  studio: { detail: [15.7, 9, 92.5, 34, 22, 8] },
};

/** The OSM ring of the whole building (kit order): the fallback when the sidecar is missing. */
const RING = [[-10.7, -103.2], [-37, -100], [-32, -76.8], [-38, -74.6], [-35.8, -68.3], [-29.7, -70.7], [-25.6, -61], [-29.4, -59.1], [-25.6, -51.5], [-21.9, -53.4], [-17.2, -45], [-20.9, -42.4], [0.1, -12.7], [4.1, -15.5], [9.1, -9.6], [10.6, 66.3], [13.4, 68.6], [-2.2, 68.6], [-2.2, 62.6], [-4, 60.1], [0.6, 56.8], [-2.8, 51.9], [-7.4, 55.3], [-16.1, 43], [-11.4, 39.7], [-14.8, 34.9], [-19.6, 38.2], [-33.8, 18.2], [-28.9, 14.7], [-32.3, 9.8], [-37.3, 13.4], [-44.2, 3.7], [-62.3, 16.3], [-48.4, 35.5], [-47.4, 34.8], [-22.6, 68.9], [-19.4, 73.3], [-20.3, 74], [-7, 92.3], [38.4, 92.7], [38.3, 85.8], [45.7, 85.8], [45.8, 75.3], [37.8, 75.3], [38, 68.5], [36.3, 68.3], [34.9, -25], [28.3, -31], [19.4, -40.4], [10.7, -50.7], [2.6, -63], [-3.6, -76], [-7.6, -89]];

/** The same plan without the risalits and the small jogs: the far walls and the eaves of the main roof. */
const SIMPLE = [[-10.7, -103.2], [-37, -100], [-32, -76.8], [-25.6, -61], [-17.2, -45], [-5.9, -28], [9.1, -9.6], [10.6, 68.6], [-2.2, 68.6], [-4, 60.1], [-44.2, 3.7], [-62.3, 16.3], [-20.3, 74], [-7, 92.3], [38.4, 92.7], [34.9, -25], [28.3, -31], [19.4, -40.4], [10.7, -50.7], [2.6, -63], [-3.6, -76], [-7.6, -89]];

/** The risalits (OSM parts of 17.8 m): plan, and the outer face [a, b] with a pediment (null: hipped roof). */
const RISALITS = [
  // the north end of the 114° front: the main entrance
  { ring: [[-13.7, 69.2], [-20.3, 74], [-7, 92.3], [-5.5, 92.3], [0.1, 88.3]], front: [[-20.3, 74], [-7, 92.3]] },
  // the south end of the 114° front
  { ring: [[-55.5, 11.6], [-62.3, 16.3], [-48.4, 35.5], [-41.6, 30.7]], front: [[-62.3, 16.3], [-48.4, 35.5]] },
  // on the side facing the Exchange, near the Strelka end
  { ring: [[45.8, 75.3], [37.8, 75.3], [26, 75.4], [26.1, 85.9], [38.3, 85.8], [45.7, 85.8]], front: [[45.7, 85.8], [45.8, 75.3]] },
  // on the yard side
  { ring: [[-19.7, -81.5], [-38, -74.6], [-35.8, -68.3], [-17.5, -75.5]], front: null },
  { ring: [[-32.3, 9.8], [-44.3, 18.3], [-40.8, 23.2], [-28.9, 14.7]], front: null },
  { ring: [[-2.8, 51.9], [-14.3, 60.3], [-10.8, 65.1], [0.6, 56.8]], front: null },
];

const PORTICO = { a: [-7, 92.3], b: [38.4, 92.7] };
const DOOR = { at: [-13.65, 83.15], bays: 5 };

function ringOf(env) {
  const o = env && env.outline ? env.outline(ID) : null;
  if (o && o.ring && o.ring.length >= 12) return o.ring;
  return RING;
}

export function build(k, env) {
  const g = k.geo(env);
  return warehouse(g, warehousePalette(k), { ring: ringOf(env), simple: SIMPLE, risalits: RISALITS, door: DOOR, portico: PORTICO });
}

export function collision(c, env) {
  warehouseCollision(c, ringOf(env), PORTICO);
}
