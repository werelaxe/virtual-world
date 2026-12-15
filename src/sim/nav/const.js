/**
 * Constants of the navigation runtime (docs/data-format.md, section nav.vwz). No dependencies: safe in workers.
 */

/** Node flags (`graph.nodeFlags[node]`). Only BORDER is used outside the street graph. */
export const NODE = Object.freeze({
  SIGNAL: 1,
  FORWARD: 2,
  BACKWARD: 4,
  CROSSING: 8,
  CROSSING_SIGNALS: 16,
  BORDER: 32,
  GIVE_WAY: 64,
  STOP: 128,
});

/** Edge flags of the street graph (`streets.edgeFlags[edge]`). */
export const EDGE = Object.freeze({
  PASSAGE: 1,
  TUNNEL: 2,
  LIT: 4,
  ROUNDABOUT: 8,
  PRIVATE: 16,
  GATED: 32,
  CROSSING: 64,
  SIDEWALK: 128,
  WALK: 256,
  PSV: 512,
});

/** Edge flags of the tram and rail graphs. */
export const TRACK = Object.freeze({ ONEWAY: 1, SERVICE: 2 });

/**
 * Flags of a directed edge (`graph.deFlags[de]`), computed at load time.
 * - `DRIVE`: vehicles may travel this direction at all (it has lanes).
 * - `PUBLIC`: ordinary through traffic may use it: DRIVE and not PRIVATE, GATED or bus-only.
 * - `THROUGH`: following PUBLIC edges from here never ends in a dead end (ambient traffic stays on these).
 * - `YIELD` / `STOP`: a give-way / stop sign stands on this approach to its end node.
 * - `BRIDGE_START` / `BRIDGE_END`: the edge is on a bridge and its first / last node (in the direction of
 *   travel) is where the deck meets the ground.
 * - `BUS_LANE`: the kerb lane of this direction (`lanes - 1`) is a bus lane (life.md 3.4: Nevsky). Buses and
 *   trolleybuses drive in it; cars keep to the other lanes and enter it only to turn right.
 */
export const DE = Object.freeze({ DRIVE: 1, PUBLIC: 2, THROUGH: 4, YIELD: 8, STOP: 16, BRIDGE_START: 32, BRIDGE_END: 64, BUS_LANE: 128 });

/** Signal states returned by `signals.vehicle()`. */
export const LIGHT = Object.freeze({ NONE: 0, GREEN: 1, AMBER: 2, RED: 3, RED_AMBER: 4 });

/** Pedestrian signal states returned by `signals.pedestrian()`. */
export const WALK = Object.freeze({ NONE: 0, GO: 1, FLASH: 2, STOP: 3 });

/** Kinds of crossing in a walking transition (`WalkStep.cross`). */
export const CROSS = Object.freeze({ NONE: 0, FREE: 1, ZEBRA: 2, SIGNAL: 3 });

/** Mover kinds of the occupancy registry (free-form small integers; these are the agreed ones). */
export const MOVER = Object.freeze({ CAR: 1, BUS: 2, TROLLEYBUS: 3, TRAM: 4, CARRIAGE: 5, SERVICE: 6, OTHER: 7 });

/** Seconds of amber after green, and of all-red after amber, in every signal plan. */
export const AMBER_S = 3;
export const ALL_RED_S = 2;
/** Seconds of red+amber shown before green. */
export const RED_AMBER_S = 1;
/** Seconds before the vehicles' green during which the pedestrian light flashes (finish crossing, do not start). */
export const WALK_FLASH_S = 5;

/** Width of a kerbside parking strip, metres (street.md 9.4: "parking 2"). */
export const PARKING_STRIP = 2.0;

/** Priority rank of the street classes (higher wins at an unsignalled junction). 0 = not drivable. */
export const CLASS_RANK = Object.freeze({
  motorway: 9,
  motorway_link: 9,
  trunk: 8,
  trunk_link: 8,
  primary: 7,
  primary_link: 7,
  secondary: 6,
  secondary_link: 6,
  tertiary: 5,
  tertiary_link: 5,
  unclassified: 4,
  residential: 3,
  road: 3,
  living_street: 2,
  service: 1,
  track: 1,
});

/** Lane width by class, metres: the table the data pipeline used to derive the carriageway width. */
export const LANE_WIDTH = Object.freeze({
  motorway: 3.75,
  trunk: 3.5,
  primary: 3.5,
  secondary: 3.4,
  tertiary: 3.25,
  unclassified: 3.1,
  residential: 3.1,
  living_street: 3.5,
  road: 3.1,
  service: 3.0,
  track: 3.0,
});

/** Classes whose kerbs carry rows of parked cars when the carriageway has room (street.md tier C). */
export const PARKING_CLASSES = Object.freeze(['tertiary', 'unclassified', 'residential']);

/** Classes a pedestrian may cross anywhere (life.md 6.3: "cross tier C anywhere"). */
export const FREE_CROSS_MAX_RANK = 5;

/** Directed-edge helpers: `de = edge * 2 + dir`, dir 0 = a -> b (forward), 1 = b -> a. */
export const deOf = (edge, dir) => edge * 2 + dir;
export const edgeOf = (de) => de >> 1;
export const dirOf = (de) => de & 1;
export const reverseOf = (de) => de ^ 1;
