/**
 * Северный пакгауз Биржи — the North Warehouse of the Exchange (G. Lucchini, 1826–1832 [K]), Makarov Embankment 2,
 * today the Dokuchaev Central Museum of Soil Science. Dossier docs/style/landmarks.md §3.11 "Flanking buildings":
 * the North Warehouse 127 × 47 m, "plain two-storey blocks with Doric porticos ... pale yellow-grey `#DDD3B6` with
 * white". The twin of the South Warehouse (`zoological-museum`), drawn by the same composer
 * (src/world/landmark/ext/neva-north/warehouse.js), so the two frame the Exchange alike seen from the river.
 *
 * Fitted to OSM 97552311 (`north-warehouse.osm.json`, an L of 127 × 47 m, 19.6 m, hipped roof): the long block runs
 * along the Malaya Neva (its 81 m side faces 18°, the 73 m back 198°); at its east end a wing turns towards the
 * Exchange. Fronts: 58°, the 45.6 m end towards the Strelka and the north rostral column, with the Doric portico
 * [E: placed as on the South Warehouse]; 149°, the 24 m end facing the Exchange's flank, with the door (OSM
 * entrance).
 *
 * Local frame: origin = the centre of the OSM outline's box; +z = 58° (the Strelka end), +x = 328°.
 */
import { warehouse, warehousePalette, warehouseCollision } from '../../../world/landmark/ext/neva-north/warehouse.js';

const ID = 97552311;

export const meta = {
  id: 'north-warehouse',
  name: 'Северный пакгауз Биржи (Музей почвоведения)',
  replaces: [ID],
  at: { e: -695, n: 595 },
  facing: 58,
  ground: 'curb',
  radius: 80,
  height: 19.6,
  flood: { color: '#FFE6C4', strength: 0.8 },
  studio: { detail: [-32.1, 9, 35.9, 34, 22, 8] },
};

/** The OSM ring (kit order): the fallback when the sidecar is missing. */
const RING = [[44.7, -42.7], [-11.4, 4.2], [-11.7, 13.1], [-54.5, 12.1], [-54.9, 36], [-9.3, 35.9], [-1.3, 29.1], [61.1, -23.1]];

const PORTICO = { a: [-54.9, 36], b: [-9.3, 35.9] };
const DOOR = { at: [-54.7, 24.05], bays: 5 };

function ringOf(env) {
  const o = env && env.outline ? env.outline(ID) : null;
  if (o && o.ring && o.ring.length >= 6) return o.ring;
  return RING;
}

export function build(k, env) {
  const g = k.geo(env);
  const ring = ringOf(env);
  return warehouse(g, warehousePalette(k), { ring, simple: ring, door: DOOR, portico: PORTICO });
}

export function collision(c, env) {
  warehouseCollision(c, ringOf(env), PORTICO);
}
