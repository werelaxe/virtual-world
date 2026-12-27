/**
 * `TrafficSim`: the moving cars near the player on the street graph of `ctx.world.nav` (life.md §3.4).
 *
 * Pure: no three.js, no DOM. The traffic system (src/sim/traffic.js) feeds it the player, the clock and the
 * weather, steps it every frame and draws its cars; the tests drive it headless on the real graph.
 *
 * ```js
 * const sim = new TrafficSim(nav, { seed: 1, capacity: 250 });
 * sim.setArea(x, z, radius);                       // around the player
 * sim.setClock(hour, dayOfYear, { rain, snow, fog }, density);
 * sim.setPlayer(x, y, z, onFoot);
 * sim.isVisible = (x, y, z) => inViewAndNear;      // spawning and despawning avoid what the player sees
 * sim.step(dt);
 * for (const c of sim.cars) draw(c.x, c.y, c.z, c.yaw, c.pitch, c.look, c.spin, c.steer, c.lights);
 * ```
 *
 * Driving: the Intelligent Driver Model (Treiber) towards the leader of the occupancy register (cars of every
 * system: buses, trams, the player on foot), towards the stop line when the light is red or amber, the
 * junction is not free (`occupancy.junctionBlocked`: priority to the right, main roads, left turns give way),
 * pedestrians are on or (at a zebra) waiting at the crossing, or there is no room beyond a junction where
 * standing would block someone (streams that cross, a zebra; not the bends and merges of a junction drawn as
 * several nodes, where the queue just closes up). Every
 * step is clamped to the gap, so two cars never overlap. Cars keep to their lane, change lanes to reach the
 * lane of their next turn (and leave a bus lane), slow down for turns, signal, brake (brake lamps) and hoot
 * at a player who stands in their way.
 *
 * The body follows the cursor like a trailer: the front bumper is on the lane line, the rear axle is pulled
 * after it, so the car cuts a corner the way a real one does and the front wheels steer by the curvature.
 *
 * Keeping the street near the player full: cars appear only out of sight, so a long straight avenue in view
 * would drain (its cars drive off, the ones that should replace them start far away and turn off on the way).
 * Twice a second the sim compares the cars on each stretch within `NEAR_R` of the player with the life.md
 * density of that stretch, and feeds the stretches that lack cars: a car appears on the stretch itself when
 * that spot is out of sight and the car then drives into sight, else upstream of it (the ways in, nearest and
 * straightest first: behind the player, round the corner, or beyond the visible distance ahead), so that it
 * drives into the empty stretch. A stretch within `INNER_R` that has drained
 * (beyond a red light) is fed even while queues elsewhere hold the near stretches' share (up to DRAINED_OVER
 * times it), preferably by a turn in from an approach that has green. The extra cars are balanced by taking
 * away unseen ones far from the player (the ordinary excess rule; at the cap a fed car takes the place of the
 * farthest unseen one at once). A car fed upstream follows the way it was fed along, so that it really arrives.
 *
 * Arriving (the first step, a jump of the area, `arrive()` on a teleport): the stretches within `NEAR_R` get their
 * cars at once, on their lanes at the density of the hour, a standing queue from the stop line where the light
 * shows red, else cars spaced by the car-following gap at the speed that gap allows (`_fillNear`); the rest of
 * the area is filled at random.
 *
 * People: a car stops for anybody on a crossing of its junction or of the crossings ahead on its way (the
 * register: `pedsCrossing`, `pedsAt` over a node people walk over), for people waiting at a zebra or with the
 * green man while it has not passed its line, and, whatever the register says, for anybody of the crowd in
 * front of its body or walking into its path (`sim.walkers`: the crowd of the pedestrian system, positions).
 *
 * Drawbridges (`nav.draw`, nav/draw.js; life.md 10.4): from five minutes before a bridge lifts, cars stop at
 * the line before its barrier (one too close to stop when it comes down drives on over), nobody is put down
 * on the bridge or beyond the barrier, the ways that lead only to it attract cars until the queue is as long
 * as the hour's (20-60 per approach) and next to nobody after that, and the queue surges across when the
 * barrier lifts. A fresh area gets its queues standing (`_fillQueues`).
 *
 * On a call (`sim.urgent`): every few minutes one ambulance or patrol car with its light bar on comes in on a
 * main street out of sight, drives a third faster than the street, and the car ahead of it in its lane moves
 * over to the right where there is a lane (`c.urgent`; the system plays the siren on it). At a red light of a
 * junction of one node it comes down to a crawl and drives over once nobody crosses its way; those who have
 * green there hold at their lines for it (`sim.urgentRed`).
 *
 * Business at the kerb and working machines (roles.js): vans with parcels and taxis halt in the kerb lane with
 * their hazard lights on, washing trucks, ploughs, a sweeper, a refuse truck and the sightseeing bus come by at
 * their hours. Who comes up behind somebody who stands there for a while (a halted van, a bus at its stop, a
 * sweeper: `occupancy.halt`) keeps a car's length more, pulls out into the next lane when that is free and comes
 * back after it (`_pass`).
 *
 * Out of sight includes hidden behind a house: `sim.isOccluded(x, y, z, hx, hz, L)` (optional, a few rays against
 * the walls of the collision system, see traffic/occlusion.js) lets a car appear or go inside the view cone where
 * the buildings hide it. It is asked only for spots `isVisible` calls seen, at most `OCC_PER_STEP` times a step.
 */
import { LaneCursor, EV_HELD } from '../nav/cursor.js';
import { createLeaderInfo, createBlockInfo } from '../nav/occupancy.js';
import { createConnection } from '../nav/graph.js';
import { LIGHT, WALK, MOVER, DE, EDGE, NODE } from '../nav/const.js';
import { Rng, seedFrom } from '../../core/rng.js';
import { BODY, pickMovingVehicle, pickUrgentVehicle, rearAxleZ } from '../vehicles/catalog.js';
import { theCity } from '../../cities/index.js';
import { laneDensity, laneFlow, densityKind, densityShare, streetTier, carFactor, weatherFactor } from './clock.js';
import { Roles, ROLE } from './roles.js';
import { OnRoad } from './onroad.js';
import { yardShift } from './parked.js';
import { probeHits, depthOf, reachOf } from './probe.js';
import { Standing, STILL } from './standing.js';
import { BackUp, BACK_AFTER, TRAIL_N, TRAIL_STEP, noteHeading, resetTrail, holdsFor } from './back.js';

export { probeHits };

/** Light bits (same values as vehicles/batch.js `LIGHTS`). */
const L_LOW = 1;
const L_BRAKE = 2;
const L_LEFT = 4;
const L_RIGHT = 8;
const L_BEACON = 16;
const L_TAXI = 64;
const L_SPRAY = 128;

/** Why a car brakes or stands (`car.why`), for the debug view and the tests. */
export const WHY = Object.freeze({ FREE: 0, LEADER: 1, LIGHT: 2, JUNCTION: 3, ROOM: 4, MERGE: 5, GEO: 6, PEDS: 7, PLAYER: 8, HELD: 9, SIGN: 10, BRIDGE: 11, HALT: 12 });

/** Stretches whose middle is within this distance of the player are kept at their density (see the header). */
const NEAR_R = 220;
/** ... and this inner part is checked on its own, so that a queue further off does not hide an empty street. */
const INNER_R = 100;
/**
 * Feeding spawns: never closer to the player than this, at most this many hops / metres upstream, and at most
 * this many ways in tried for one car (a square or a roundabout upstream is a tangle of short edges in sight).
 */
const FEED_MIN_D = 30;
const FEED_HOPS = 7;
const FEED_UPSTREAM = 420;
const FEED_EDGES = 32;
/**
 * A drained stretch within INNER_R is fed while all near stretches hold less than this times their share (the
 * queues at red lights near the player hold the rest of it).
 */
const DRAINED_OVER = 1.5;
/**
 * Street blocks: the directed edges of one street and one direction whose middle lies in the same square of
 * this size, metres. The cars of a block are held at its life.md number (see the header: "spread").
 */
const BLOCK = 200;
const BLOCKS = 2048;
const BLOCK_HASH = 4096;
/** The count of a block is averaged over about this many seconds (a signal cycle fills and empties it). */
const BLOCK_AVG_S = 45;
/**
 * A block is over-full when it holds on average this share more than its number, and half a car at least (a whole
 * car more in every block of a quiet street, 1 where 0.8 should be, made it twice as busy as life.md says).
 */
const BLOCK_OVER = 0.25;
const BLOCK_SLACK = 0.5;
/**
 * How strongly the fill of a block turns traffic away from it or towards it: the attraction of a way out is
 * multiplied by 1 + GAIN x (1 - cars / number) + what that error has added up to over GAIN_INT_S seconds
 * (within +-GAIN_INT_MAX: a block that stays over-full although fewer cars turn into it gets fewer still),
 * within GAIN_MIN..GAIN_MAX.
 */
const GAIN = 0.9;
const GAIN_MIN = 0.005;
const GAIN_MAX = 1.8;
const GAIN_INT_S = 60;
const GAIN_INT_MAX = 0.7;
/** ... and upwards (a lane that stays thin: few turn into a quiet street by the flows alone). */
const GAIN_INT_UP = 0.7;
/**
 * A way out that ends at lights takes at most this share of what its green lets through (1800 cars an hour a
 * lane while it is green): a turning pocket with a short green is not chosen by a third of the avenue.
 */
const SIGNAL_LOAD = 0.6;
/** A block looks this far straight ahead for a jam (metres), following the way that turns least. */
const AHEAD = 160;
const AHEAD_TURN = 0.6;
/** ... and hands this share of it on to the stretch behind. */
const AHEAD_KEEP = 0.8;
/** How much rarer a car appears on a street whose way on is over-full (`_pickSpawn`): e^(this x the error). */
const SPAWN_AHEAD = 2;
/** Ways out of a stretch that ends across another street which are looked at. */
const TEE = 3;
const WAY_OUT = DE.DRIVE | DE.PUBLIC | DE.THROUGH;
/** A car that has stood this long, seconds, on a short piece before a light now red waits there for the next green. */
const CAUGHT_S = 2;
/** Seconds that those with a new green wait for somebody who stands past the line of a light that has changed. */
const CLEAR_WAIT = 6;
/** Who has turned into a street and has no more than this of its tail before the start of the lanes is in it, metres. */
const TAIL_IN = 2.5;
/** Seconds a car on the main road must be away for one that can no longer stop to drive out before it. */
const FAR_OFF = 2.2;
/** The player moves "fast" above this speed, m/s (faster than the traffic: a flight). */
const FAST_V = 22;
/** A car appears only on a stretch with this much lane between its junctions, metres. */
const SPAWN_MIN = 8;
/** Seconds between two cars taken from over-full blocks out of sight. */
const SWAP_T = 0.25;
/** Occlusion queries a step at most (each is up to three rays, see traffic/occlusion.js). */
const OCC_PER_STEP = 16;
/** Arrival fill: never closer to a player on foot than this (metres, body centre). */
const FILL_PLAYER_CLEAR = 4;
/** Arrival fill, amber or red ahead: a queue at standstill, cars this far apart (bumper to bumper, metres). */
const QUEUE_GAP = [2.0, 3.0];

/** IDM parameters (life.md §3.4: urban driving, 0.9..1.5 s headways). */
const S0 = 2.0; // jam distance, metres
const B_COMF = 2.2; // comfortable deceleration, m/s²
const A_MIN = -9; // emergency
const FAR_MIN = -4; // for what is still pieces of street away (`_farAhead`)
/** Behind a car this many seconds of the way ahead at most, a driver brakes a little more, to let the gap grow. */
const OPEN_T = 0.7;
/** Room a driver leaves in front of somebody who crosses his way, metres. */
const ACROSS = 1;
/**
 * How fast the pedals move, m/s³: the braking builds up over a third of a second and lets go as softly (a rule that
 * changes its mind from step to step does not show as a nod). An emergency (harder than `B_HARD`) is not held back.
 */
const JERK_DOWN = 14;
const JERK_UP = 7;
const B_HARD = 4.5;
/** For a turn beyond the next edge a driver brakes once it takes this much, m/s². */
const TURN_BRAKE = 1;
/** A turn is chosen only where braking for it takes no more than this, m/s². */
const LATE_TURN = 2.6;
/** A turn sharper than this (rad) with less than this radius from lane to lane (m) is none (`_hairpin`). */
const HAIRPIN = 1.75;
/** ... and an inner link of a junction with this much room to stand on (m) holds the queue of the next light (`_stores`). */
const STORE = 10;
const HAIRPIN_R = 3;
const LOOK = 70; // metres ahead at which the next edge is chosen
const LANE_FREE_AHEAD = 5;
/**
 * Passing somebody who stands in the lane for a while (`_pass`): looked for this far ahead (metres); the extra room
 * kept to them so that there is space to pull out; at least this much is needed for it; the lane change is spread
 * over the room there is divided by this; and so much road must be left beyond them to come back to a lane that
 * the way on needs.
 */
const PASS_LOOK = 48;
const PASS_ROOM = 5;
const PASS_MIN = 5.4;
const PASS_CLEAR = 0.85;
const PASS_BACK = 20;
/** Metres more room in the next lane for which a car in a queue, or behind a slow one, moves over (`_shorter`). */
const SHORTER_STOP = 6;
const SHORTER_GO = 16;
/** Seconds behind a halted car after which a smaller gap in the next lane does. */
const LET_IN = 8;
/** After this share of a lane change the nose is clear of the car ahead in the lane it leaves. */
const PULL_CLEAR = 0.72;
/** Sparse traffic (the small hours): the near streets are fed when they lack this much of a car as a whole. */
const NIGHT_NET = 0.6;
/** The way through a junction drawn as several nodes is chosen at its stop line: at most this many edges on. */
const THRU_MAX = 6;
/**
 * A driver knows where he goes at least this far ahead, metres: a turn at the end of a piece of street of a few metres,
 * chosen only on that piece, was braked for on the nose.
 */
const KNOWN = 48;
/** On an edge shorter than this the lane for the move after it is taken before it. */
const LANE_KNOWN = 60;
/** What waits at the end of the next piece of street is looked at before the piece begins when it is this short, metres. */
const SHORT_WAY = 25;
/** Inside a junction the way of the others is looked at this far past the node, and a nose stays back this much for it, metres. */
const DEEP_WAY = 12;
const DEEP_BACK = 9;
/**
 * A link inside a junction holds a waiting car when the lanes on it are this much longer than the car, metres
 * (its tail must be clear of the junction behind: on a link of a boulevard's width it would close a ring of
 * cars waiting for each other).
 */
const WAIT_IN = 0.5;
/** A car beyond a junction driving at least this fast is not in the way of who follows it through, m/s. */
const FLOW_V = 2.5;
/** A car inside a junction stops this far short of the lane it turns into while people cross that street. */
const CROSS_SHORT = 2.5;
/** Braking a driver uses for a person stepping onto the crossing ahead, m/s² (never drive through people). */
const B_PEDS = 6;
/** ... and for one in his path or walking into it whom he has in view, m/s². */
const B_SEEN = 4;
/**
 * ... and what he brakes with for people who have just stepped onto the crossing somewhere, or are about to: when it
 * takes more he looks at where they are (`_walkerGap`), and drives on before somebody who leaves the far kerb.
 */
const B_CALM = 3.4;
/** ... and for a queue beyond the junction that has just come to a stand: who would have to brake harder drives on, m/s². */
const B_LATE = 4.2;
/** ... and to get down to the speed of a bend or a slower street, m/s². */
const B_SLOW = 3.4;
/**
 * An ambulance or a patrol car on a call drives through the area this often by day, seconds (life.md §3.3: one
 * passes a tier B point with its siren every 15-25 min; the area holds four or five such streets); at night
 * three times as rarely.
 */
const URGENT_EVERY = [200, 380];
/** It drives this much over the speed of the street, and wants this much less of a gap. */
const URGENT_V = 1.3;
/** Cars this close ahead of it in its lane move over to the right where there is a lane, metres. */
const URGENT_CLEAR = 60;
/**
 * At a red light it comes down to this speed (m/s) within this many metres of the line, and drives over when
 * nobody is in the junction on a path that crosses its own and nobody with green is within this many seconds
 * of it; the cars that have green and have not passed their line let it go first.
 */
const URGENT_CREEP = 5.5;
const URGENT_LINE = 14;
const URGENT_LOOK = 3.5;
/**
 * The last look of a walker at the kerb (`stepInto`): the first metres of the way across, how far ahead of
 * a moving car (seconds of its speed, at most this many metres) nobody steps out, for how many seconds a
 * car that stands for people somewhere else than at the line of their own crossing is in their way, and the
 * room a moving car keeps to each side (m).
 */
const STEP_REACH = 3;
const STEP_AHEAD = 1.4;
const STEP_SWEEP = 8;
const STEP_PATIENCE = 20;
const STEP_SIDE = 0.75;
/**
 * The walker net and the band people cross in: half its width (m), how much further ahead than a walker in the
 * way a band is looked for, and the nose stops this far before it.
 */
const BAND_HALF = 2;
const BAND_AHEAD = 5;
const BAND_SHORT = 0.6;
/** A car this close to the barrier of a drawbridge when it comes down (by this braking, m/s2) drives on over. */
const B_GATE = 4.5;
/** ... during this many minutes after the barriers came down; later every car stops at the line. */
const GATE_LATE = 0.25;
/** While the queue before a raised bridge is shorter than it should be, the way to it attracts this much more. */
const GATE_PULL = 4;
/** ... and this much when the queue is as long as it should be: nearly everybody drives round. */
const GATE_FULL = 0.03;
/** ... and where the way to it begins beyond the area, somebody drives up every so many seconds at the most. */
const JOIN_T = 4;
/** Walkers on a carriageway the cars look at in one step, at most. */
const WALKERS = 192;
/**
 * Seconds a car waits for another one in its way (outside the lane order) before the lock is broken: out of the
 * player's sight the car is taken away. In sight one of the two backs up long before that (back.js); only where
 * neither has the room and they still wait for each other after GEO_GIVE_UP_SEEN, the last resort is to drive
 * through (who waits for somebody that will drive on by himself never does).
 */
const GEO_GIVE_UP = 12;
const GEO_GIVE_UP_SEEN = 60;
const STUCK_S = 150; // a car not visible that has stood this long is taken away
/**
 * Patience, seconds of standing: after it a driver squeezes into the queue beyond a junction without waiting for
 * room for the whole body, and after 1.5 times it forces their way through a junction whose priority keeps them
 * waiting (a jam at the peak otherwise locks for good in the junction clusters of the centre). Lights are obeyed
 * always.
 */
const PATIENCE = 90;
/**
 * A way back round a short link between the two carriageways of a street (or two roads side by side) needs this much
 * room between their left lanes, by the kind of the body (car, van, truck or bus), metres: the turning circle of
 * its middle. Links up to this long are looked at.
 */
const U_ROOM = [9.5, 11.5, 16];
const U_LINK = 22;
/** Lateral acceleration in turns, m/s². */
const A_LAT = 2.6;

/**
 * Who crosses the rails or turns onto them looks for a tram over this many seconds of its way, a body of it every
 * `TRAM_STEP` metres, so much wider than it is, and stops so much before the first metre where the two would touch. So
 * much of the own way is looked at, metres (`OWN_N` floats a point, one every `OWN_STEP`).
 */
const TRAM_TIME = 7;
const TRAM_STEP = 1.5;
const TRAM_WIDE = 0.9;
const TRAM_BEFORE = 0.7;
/** `why` of a tram that brakes for its light, or for its stop (transit/sim.js). */
const BIG_WHY_LIGHT = 2;
const BIG_WHY_STOP = 1;
const OWN_MAX = 24;
const OWN_N = 5;
const OWN_STEP = 1;
/** Seconds of its way a moving bus or tram keeps clear before it, for the cars that would cross it. */
const BIG_AHEAD = 1.6;
/** How far beside a bus that asks to be let in the room lies that it needs, metres from middle to middle. */
const BIG_ASKS = 3.3;

/** Metres back along a street of short pieces a driver at a junction sees who comes along it. */
const SEE_BACK = 60;
/** ... and inside a junction who is there this many seconds after him. */
const SEE_IN = 1.5;
/** How far along its way through a junction a car that moves off looks for one that stands across it, metres ... */
const ACROSS_FAR = 12;
/** ... and how long that keeps it at its line, seconds of waiting. */
const BODY_WAIT = 45;

/** Spatial hash of the cars: cell size, metres, and bucket count. */
const CELL = 10;
const HASH = 1024;

function hashCell(i, j) {
  return (Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) & (HASH - 1);
}

const _S = { x: 0, y: 0, z: 0, hx: 0, hz: -1, slope: 0 };
const _B = { x: 0, z: 0, bx: 0, bz: -1, L: 0, W: 0 };
const _S2 = { x: 0, y: 0, z: 0, hx: 0, hz: -1, slope: 0 };
const _hit = { de: -1, lane: 0, offset: 0, dist: 0, s: 0 };
const _lead = createLeaderInfo();
const _info = createLeaderInfo();
const _block = createBlockInfo();

/**
 * @typedef {Object} TrafficCar
 * @property {number} id occupancy mover id
 * @property {LaneCursor} cur
 * @property {{type: number, colour: number, accent: number, livery: number, metallic: boolean, dirt: number, beacon: boolean}} look
 * @property {number} x @property {number} y @property {number} z centre of the footprint on the ground (world)
 * @property {number} yaw radians (0 faces -Z) @property {number} pitch nose up @property {number} v speed m/s
 * @property {number} spin wheel angle @property {number} steer front wheel angle (right positive)
 * @property {number} lights `LIGHTS.*` bits @property {number} seed 0..1
 * @property {boolean} tunnel on a tunnel edge: simulate, do not draw
 */

class Car {
  constructor(g) {
    this.cur = new LaneCursor(g);
    this.id = -1;
    this.serial = 0;
    this.look = null;
    this.type = 0;
    this.L = 4.5;
    this.W = 1.8;
    this.wb = 2.7;
    this.rw = 0.32;
    /** Front bumper to rear axle, metres. */
    this.dRA = 3.5;
    this.v = 0;
    this.acc = 0;
    this.v0f = 1;
    this.T = 1.2;
    this.aMax = 1.6;
    this.fx = 0;
    this.fy = 0;
    this.fz = 0;
    this.rx = 0;
    this.rz = 0;
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.yaw = 0;
    this.pitch = 0;
    this.hx = 0;
    this.hz = -1;
    /** Unit heading of the body (front minus rear axle). */
    this.bx = 0;
    this.bz = -1;
    this.spin = 0;
    this.steer = 0;
    this.lights = 0;
    this.seed = 0;
    this.wantLane = -1;
    /** The lanes that lead where it goes (bit mask, see `_planLane`). */
    this.lanes = 0;
    this.laneT = 0;
    /** Seconds until it looks for a shorter queue again (`_shorter`). */
    this.shortT = 0;
    this.commitDe = -1;
    /** The short piece whose light this car clears whatever it shows (`_commit`), -1 none. */
    this.lightOff = -1;
    this.stoppedAt = -1;
    this.zebraYield = true;
    this.vTurn = 99;
    this.turnSign = 0;
    this.leaving = false;
    this.wait = 0;
    this.playerWait = 0;
    this.hornT = 0;
    this.tunnel = false;
    this.cls = 0;
    this.lin = null;
    this.held = 0;
    this.age = 0;
    this._idx = -1;
    this.why = 0;
    /** `why` of the step before. */
    this.was = 0;
    this.blockedBy = -1;
    this.geoWait = 0;
    /** The bus or tram this one waits for (`_bigLeader`), null none. */
    this.geoBig = null;
    /** Waits for another one that waits for it, and has given up on it (`_giveUp`). */
    this.thruT = 0;
    // backing up for another car (back.js)
    this.odo = 0;
    this.trail = new Float32Array(TRAIL_N * 2);
    this.backing = 0;
    this.backT = 0;
    this.backLeft = 0;
    this.backFor = -1;
    this.backBig = null;
    this.backN = 0;
    this.next2 = -1;
    /** The edges after `cur.next` through the junction ahead (its inner links, then the way out of it). */
    this.thru = new Int32Array(THRU_MAX);
    this.thruN = 0;
    /** How far ahead the way is chosen, metres from the nose (counted down as it drives, see `_extend`). */
    this.known = 0;
    /** The link inside a junction this car drives onto to wait there for a gap (a left turn), -1 none. */
    this.waitIn = -1;
    /** Fed upstream of an empty stretch near the player and not there yet (see `_nearDeficit`). */
    this.fed = false;
    this.fedT = 0;
    /** The edge it was on before this one, -1 unknown. */
    this.fromDe = -1;
    /** Seconds without real progress (creeping counts as standing); drives the patience rules. */
    this.stall = 0;
    /** Was the car in the player's sight at the last step (`isVisible`). */
    this.seen = false;
    /** A fed car's way to the stretch it was fed for: directed edges, `routeI` the next one to take. */
    this.route = null;
    this.routeN = 0;
    this.routeI = 0;
    this.idle();
  }

  /** No business of its own (roles.js): role, speed cap, halt, the mover it is passing. */
  idle() {
    /** `ROLE.*`: a washing truck, a sweeper ... */
    this.role = 0;
    /** Speed cap, m/s (0: none). */
    this.vCap = 0;
    /** Keeps to its street; keeps to the main streets; keeps its lane. */
    this.straight = false;
    this.main = false;
    this.keepLane = false;
    /** Halting at the kerb: the stretch (-1 no), the spot, the lane, how far out of its middle, for how long, seconds left (standing). */
    this.haltDe = -1;
    this.haltIn = 0;
    this.haltS = 0;
    this.haltLane = 0;
    this.haltFor = 0;
    this.halt = 0;
    /** Offset to the right of the lane's middle it wants, metres. */
    this.offTo = 0;
    /** The mover it is passing (-1 none); is there somebody ahead whom it wants to pass. */
    this.passId = -1;
    this.obst = false;
    this.passWait = 0;
  }
}

/** 17 points of a curve `p` across a junction into `P` from `n` on (while there is room); returns the new `n`. */
function putCurve(P, n, p) {
  for (let k = 0; k <= 16 && n < P.length - 2; k++) {
    const t = k / 16;
    const u = 1 - t;
    const b0 = u * u * u;
    const b1 = 3 * u * u * t;
    const b2 = 3 * u * t * t;
    const b3 = t * t * t;
    P[n++] = b0 * p[0] + b1 * p[2] + b2 * p[4] + b3 * p[6];
    P[n++] = b0 * p[1] + b1 * p[3] + b2 * p[5] + b3 * p[7];
  }
  return n;
}

export class TrafficSim {
  /**
   * @param {Object} nav `ctx.world.nav` (or `createNav(...)`): streets, occupancy, signals, router
   * @param {{seed?: number, capacity?: number}} [opts]
   */
  constructor(nav, opts = {}) {
    this.nav = nav;
    /**
     * The buses and trams, when there are any (`{ vehicles }`, each with `pose`, `def`, `v`): set by the owner,
     * for the last guard against their bodies (`_gatherBig`).
     */
    this.transit = null;
    this._big = [];
    this._bigN = 0;
    this.g = nav.streets;
    this.occ = nav.occupancy;
    this.signals = nav.signals;
    this.router = nav.router;
    /** Drawbridges (nav/draw.js), when the nav service has them: barriers on the lanes, which are closed. */
    this.draw = nav.draw && nav.draw.streets ? nav.draw : null;
    this._drawT = this.draw ? this.draw.streets : null;
    const nGates = this._drawT ? this._drawT.gateList.length : 0;
    /** Per barrier: the cars that wait before it, and how many should (life.md 3.4 "Night"). */
    this._gateHave = new Int16Array(nGates);
    this._gateWant = new Int16Array(nGates);
    this._gateIdx = new Map();
    for (let i = 0; i < nGates; i++) this._gateIdx.set(this._drawT.gateList[i], i);
    /** Hard cap of moving cars. */
    this.capacity = opts.capacity || 250;
    this.rng = new Rng(seedFrom('traffic', opts.seed || 1));
    /** @type {TrafficCar[]} active cars */
    this.cars = [];
    this._pool = [];
    this._byId = [];
    this._serial = 0;
    this.time = 0;
    // area
    this.cx = 0;
    this.cz = 0;
    this.radius = 350;
    /** Radius actually filled (shrunk when the target would exceed the cap). */
    this.effRadius = 350;
    this._areaX = Infinity;
    this._areaZ = Infinity;
    this._areaR = 0;
    this._cand = new Int32Array(4096);
    this._candDe = new Int32Array(8192);
    this._candW = new Float64Array(8192);
    this._candN = 0;
    this._candTotal = 0;
    this._laneMetres = 0;
    /** Per candidate: its weight at the peak (cars), the life.md column set, the block, the cars on it now. */
    this._candPeak = new Float64Array(8192);
    this._candKind = new Uint8Array(8192);
    this._candNew = new Uint8Array(8192);
    /** 1: long enough for a car to appear on. */
    this._candSpawn = new Uint8Array(8192);
    this._candGroup = new Int16Array(8192);
    /** Candidate index of the stretch about `AHEAD` metres straight on from each candidate (-1 none). */
    this._candAhead = new Int16Array(8192).fill(-1);
    /** ... and where a stretch ends across another street: the stretches its ways out lead to (`TEE` each). */
    this._candTee = new Int16Array(8192 * TEE).fill(-1);
    // the pieces of street too short to hold a car, and the candidate each leads to straight on (-1: none)
    this._pieceDe = new Int32Array(8192);
    this._pieceTo = new Int16Array(8192 * TEE);
    this._pieceN = 0;
    this._candCnt = new Float32Array(8192);
    this._old = new Int32Array(8192);
    /** The car factor the weights were worked out for (-1: not yet). */
    this._fc = -1;
    this._weighDirty = true;
    /** Cars on every directed edge, averaged over BLOCK_AVG_S (kept while the edge stays in the area). */
    this._avg = new Float32Array(this.g.edgeCount * 2);
    /** How much each directed edge attracts turning traffic by its block's fill (1: as full as it should be). */
    this._gain = new Float32Array(this.g.edgeCount * 2).fill(1);
    /**
     * The walkers of the city, when there are any: an object with `cap, mode, x, y, z, key1, key2` and, for
     * where they are heading, `hx, hz, v` per agent (the crowd of src/sim/people; `key1 >= 0 || key2 >= 0`
     * while the agent is on a carriageway). Set by the traffic system; cars brake for anybody on the
     * carriageway who is in front of the bonnet, or walks into its way, whatever the crossing registry says.
     */
    this.walkers = null;
    this._wx = new Float32Array(WALKERS);
    this._wy = new Float32Array(WALKERS);
    this._wz = new Float32Array(WALKERS);
    this._wvx = new Float32Array(WALKERS);
    this._wvz = new Float32Array(WALKERS);
    // ... and the line of the crossing each is on: its start, its direction, its length (0: not known)
    this._wbx = new Float32Array(WALKERS);
    this._wbz = new Float32Array(WALKERS);
    this._wbux = new Float32Array(WALKERS);
    this._wbuz = new Float32Array(WALKERS);
    this._wbl = new Float32Array(WALKERS);
    this._wn = 0;
    this._walkHard = Infinity;
    /** How far over-full each directed edge and the way straight on from it is (0 or negative, see `_census`). */
    this._errAhead = new Float32Array(this.g.edgeCount * 2);
    /** The integral part of the gain per directed edge (the edges of a block move together). */
    this._gainI = new Float32Array(this.g.edgeCount * 2);
    /** Flow a directed edge should carry at the peak, cars an hour (-1: not worked out yet). */
    this._flow = new Float32Array(this.g.edgeCount * 2).fill(-1);
    this._weigh = (o) => this._flowOf(o) * this._gain[o] * this._gateFactor(o);
    /** ... for a coach or a sightseeing bus: the main streets. */
    this._weighMain = (o) => this._weigh(o) * (streetTier(this.g, o >> 1) <= 'B' ? 1 : 0.02);
    /** Do vans and taxis halt at the kerb. */
    this.halts = true;
    // blocks: hash of (street, heading, square) -> block, per block what it should hold, holds, holds on average
    this._bhA = new Int32Array(BLOCK_HASH);
    this._bhB = new Int32Array(BLOCK_HASH);
    this._bhV = new Int16Array(BLOCK_HASH);
    this._grpN = 0;
    this._grpWant = new Float32Array(BLOCKS);
    this._grpHave = new Float32Array(BLOCKS);
    this._grpAvg = new Float32Array(BLOCKS);
    this._grpSur = new Float32Array(BLOCKS);
    this._surTotal = 0;
    this._censusT = 0;
    this._swapT = 0;
    /** Hold every block at its life.md number (deficit spawning, surplus removal, fill-aware turns). */
    this.spread = true;
    // stretches near the player: candidate index of every directed edge (-1: not a candidate), the near ones,
    // their cars now and how many are missing (cumulative, for a weighted pick)
    this._candIdx = new Int32Array(this.g.edgeCount * 2).fill(-1);
    this._nearC = new Int32Array(1024);
    this._nearN = 0;
    this._nearCount = new Float32Array(1024);
    this._nearInner = new Uint8Array(1024);
    /** 1 for a candidate (index of `_candDe`) that is in the near list. */
    this._isNear = new Uint8Array(8192);
    /** While filling an arrival at random: leave the near stretches (`_fillNear` did them) alone. */
    this._skipNear = false;
    this._drainFeed = false;
    this._defW = new Float64Array(1024);
    this._defTotal = 0;
    this._netMissing = 0;
    this._feedT = 0;
    /** Feed the stretches near the player (see the header); off: the plain uniform spawning. */
    this.feed = true;
    /** Lowest lane of each directed edge clear of an opposing carriageway (-1: not worked out yet). */
    // clock
    this.hour = 13;
    this.dayOfYear = 172;
    this.weather = { rain: 0, snow: 0, fog: 0, cover: 0 };
    this.density = 1;
    this.speedFactor = 1;
    this.lowBeams = false;
    this.wetness = 0;
    /** Target number of moving cars right now. */
    this.target = 0;
    // player
    this.px = 0;
    this.py = 0;
    this.pz = 0;
    this.playerOn = false;
    /** `(x, y, z) => boolean`: would a car appearing or vanishing here be seen? Default: never. */
    this.isVisible = null;
    /**
     * `(x, y, z, hx, hz, L) => boolean`, optional: is a body (centre on the ground, unit heading, length) that
     * `isVisible` calls seen hidden behind a house? Asked at most OCC_PER_STEP times a step.
     */
    this.isOccluded = null;
    this._occBudget = 0;
    /** The next step is an arrival (`arrive()`): the near stretches are filled afresh. */
    this._arrive = false;
    /** The refresh of the area at which each directed edge was last a near stretch, and the refresh count. */
    this._nearAt = new Int32Array(this.g.edgeCount * 2).fill(-9);
    this._refreshN = 0;
    /** 1: the near stretch was not one at the refresh before (the player came to it). */
    this._nearFresh = new Uint8Array(1024);
    /** Speed of the area's centre (the player), m/s, smoothed; seconds left of "moving fast" (`FAST_V`). */
    this._moveV = 0;
    this._moveX = NaN;
    this._moveZ = NaN;
    this._fastT = 0;
    /** The ways upstream of the current feed, breadth first (see `_feed`): edge, parent entry, hops, metres. */
    this._fqDe = new Int32Array(FEED_EDGES);
    this._fqPar = new Int16Array(FEED_EDGES);
    this._fqHop = new Uint8Array(FEED_EDGES);
    this._fqDist = new Float32Array(FEED_EDGES);
    this._fqScore = new Float32Array(FEED_EDGES);
    /** Called when a car appears (`(car) => void`), e.g. to cache colours. */
    this.onSpawn = null;
    /** Called when a car is removed. */
    this.onRemove = null;
    /** Horns since the last `takeHorns`: car objects (at most 8). */
    this.horns = [];
    this._initial = true;
    this._clockT = 0;
    this.stats = { hardStops: 0, spawned: 0, removed: 0, stuck: 0, maxWait: 0, held: 0, blockedByPlayer: 0, failedSpawns: 0, fed: 0, nearMissing: 0, filled: 0, swapped: 0, thinned: 0, occTests: 0, occHidden: 0, urgentRuns: 0, madeWay: 0, backed: 0, droveThrough: 0, redRuns: 0, passes: 0, shorter: 0 };
    /** Business at the kerb, working machines (see roles.js). */
    this.roles = new Roles(this, opts.seed || 1);
    /** Ambulances and patrol cars on a call (light bar, siren): false = none. */
    this.urgent = true;
    /** May the one on a call cross a red light (at a crawl, when the junction is clear)? */
    this.urgentRed = true;
    this._urgentT = this.rng.range(40, URGENT_EVERY[0]);
    this._urgentDue = false;
    // the one on a call that waits at a red light for the junction to clear: mover id, its way in and out, when
    this._urgentId = -1;
    this._urgentDe = -1;
    this._urgentOut = -1;
    this._urgentAt = -1e9;
    this._areaCb = { cx: 0, cz: 0, radius: 0, weigh: null };
    /** Pull the traffic gently back towards the area (only a wide circle). */
    this.pull = true;
    this.roomRule = true;
    this.geoSkipWaiting = false;
    this.backUp = new BackUp(this);
    /** Patience rules (see PATIENCE). */
    this.patienceRoom = true;
    this.patienceJunction = false;
    this.patience = PATIENCE;
    this._hHead = new Int32Array(HASH);
    this._hNext = new Int32Array(512);
    this._geoSpeed = 0;
    this._geoAcc = 0;
    /** Cosine between the headings of the two. */
    this._geoCos = 1;
    this._geoId = -1;
    /** Turns looked at by `_hairpin`. */
    this._hairpins = new Map();
    this._setbacks = new Float32Array(this.g.edgeCount * 2).fill(-1);
    /** Per directed edge: 1 when it is a link inside a junction too short to stand on (`_noRoom`), -1 not known. */
    this._tight = new Int8Array(this.g.edgeCount * 2).fill(-1);
    this._bigAt = { x: 0, y: 0, z: 0, bx: 0, bz: -1, L: 0, W: 0 };
    this._meAt = { x: 0, y: 0, z: 0, bx: 0, bz: -1, L: 0, W: 0 };
    this._own = new Float32Array(OWN_N * (OWN_MAX / OWN_STEP + 6));
    this._conn = createConnection();
    this._standing = new Standing();
    this._pts = new Float32Array(8192);
    this._probe = { x: 0, z: 0, bx: 0, bz: -1, L: 4, W: 2 };
  }

  /* ------------------------------------------------------------------------------------------- inputs */

  /** Centre and radius of the simulated area (the player). A jump of more than a radius refills the area. */
  setArea(x, z, radius) {
    if (Math.hypot(x - this.cx, z - this.cz) > Math.max(250, radius)) this._initial = true;
    this.cx = x;
    this.cz = z;
    this.radius = radius;
  }

  /**
   * The master clock and the density setting.
   * @param {number} hour @param {number} dayOfYear
   * @param {{rain?: number, snow?: number, fog?: number, cover?: number}} weather `cover`: fresh snow on the roadway, 0..1
   * @param {number} density setting multiplier (1 = life.md numbers)
   * @param {{lowBeams?: boolean, wetness?: number}} [env]
   */
  setClock(hour, dayOfYear, weather, density, env) {
    this.hour = hour;
    this.dayOfYear = dayOfYear;
    this.weather.rain = weather.rain || 0;
    this.weather.snow = weather.snow || 0;
    this.weather.fog = weather.fog || 0;
    this.weather.cover = weather.cover || 0;
    this.density = density;
    if (env) {
      this.lowBeams = !!env.lowBeams;
      this.wetness = env.wetness || 0;
    }
  }

  /**
   * The player arrived (a teleport): at the next step the stretches near them get their cars at once (see the
   * header), whatever the distance of the jump.
   */
  arrive() {
    this._initial = true;
    this._arrive = true;
  }

  /** Where the player is; `onFoot` false (flying, in a vehicle) makes the cars ignore them. */
  setPlayer(x, y, z, onFoot) {
    this.px = x;
    this.py = y;
    this.pz = z;
    this.playerOn = onFoot;
  }

  /** Horns sounded since the last call (cars), and clear the list. */
  takeHorns(out) {
    for (const c of this.horns) out.push(c);
    this.horns.length = 0;
    return out;
  }

  /* --------------------------------------------------------------------------------------------- area */

  _refreshArea() {
    const g = this.g;
    const R = this.radius;
    // (-2: was in the area before this refresh, so its average count carries over)
    const oldN = this._candN;
    const old = this._old;
    for (let k = 0; k < oldN; k++) {
      const de = this._candDe[k];
      old[k] = de;
      this._candIdx[de] = -2;
      this._gain[de] = 1;
      this._isNear[k] = 0;
    }
    this._nearN = 0;
    const serial = ++this._refreshN;
    const n = g.edgesInRadius(this.cx, this.cz, R, this._cand, 3);
    let laneM = 0;
    let k = 0;
    let total = 0;
    for (let i = 0; i < this._pieceN; i++) this._gain[this._pieceDe[i]] = 1;
    this._pieceN = 0;
    // weights: moving cars per metre of lane x lane metres; the target is their sum (x the clock)
    for (let i = 0; i < n; i++) {
      const e = this._cand[i];
      if (g.edgeFlags[e] & (EDGE.PRIVATE | EDGE.GATED)) continue;
      const dens = laneDensity(g, e) / 100;
      if (dens <= 0) continue;
      const len = g.edgeLen[e];
      for (let dir = 0; dir < 2; dir++) {
        const de = 2 * e + dir;
        if (!(g.deFlags[de] & DE.PUBLIC) || !(g.deFlags[de] & DE.DRIVE)) continue;
        // (nobody is put down driving into a dead end: he would have to turn round among the parked cars there)
        if (!(g.deFlags[de] & DE.THROUGH)) continue;
        const lanes = g.carLanes(de);
        if (lanes <= 0) continue;
        // the lane between its junctions counts, and the junction too where only yard entries join: the
        // street runs on there (a lane cut into pieces of 10 m by its gateways would want half its cars
        // otherwise). A car appears only where it has the room to (`SPAWN_MIN`)
        const usable = g.laneEnd(de) - g.laneStart(de);
        let eff = usable;
        if (this._minorNode(g.startNode(de), e)) eff += g.laneStart(de);
        if (this._minorNode(g.endNode(de), e)) eff += len - g.laneEnd(de);
        if (usable < SPAWN_MIN && eff < usable + 1) {
          if (this._pieceN < this._pieceDe.length) this._pieceDe[this._pieceN++] = de;
          continue;
        }
        const w = lanes * eff * dens;
        if (k >= this._candDe.length) break;
        this._candDe[k] = de;
        this._candSpawn[k] = usable >= SPAWN_MIN ? 1 : 0;
        this._candNew[k] = this._candIdx[de] === -2 && !this._initial ? 0 : 1;
        this._candIdx[de] = k;
        this._candPeak[k] = w;
        this._candKind[k] = densityKind(g, e);
        total += w;
        this._candW[k] = total;
        laneM += lanes * eff;
        // near the player: the middle of the usable lane within NEAR_R
        if (usable >= SPAWN_MIN && this._nearN < this._nearC.length) {
          g.sample(de, (g.laneStart(de) + g.laneEnd(de)) / 2, 0, _S, 1);
          const dm = Math.hypot(_S.x - this.cx, _S.z - this.cz);
          if (dm < NEAR_R) {
            this._nearInner[this._nearN] = dm < INNER_R ? 1 : 0;
            this._nearFresh[this._nearN] = this._nearAt[de] === serial - 1 ? 0 : 1;
            this._nearAt[de] = serial;
            this._nearC[this._nearN++] = k;
            this._isNear[k] = 1;
          }
        }
        k++;
      }
    }
    this._candN = k;
    this._candTotal = total;
    this._laneMetres = laneM;
    this._areaX = this.cx;
    this._areaZ = this.cz;
    this._areaR = R;
    for (let i = 0; i < oldN; i++) {
      if (this._candIdx[old[i]] !== -2) continue;
      this._candIdx[old[i]] = -1;
      this._gainI[old[i]] = 0;
      this._errAhead[old[i]] = 0;
    }
    this._weighDirty = true;
    this._buildBlocks();
    this._buildAhead();
  }

  /**
   * For every stretch of the area, the stretch a car reaches by driving straight on for `AHEAD` metres: a jam
   * there holds back the traffic that turns into this one (see `_census`), as the queue of a bottleneck would
   * only grow by what turns in behind it.
   */
  _buildAhead() {
    const g = this.g;
    const N = this._candN;
    for (let k = 0; k < N; k++) {
      const de = this._candDe[k];
      let cur = de;
      let dist = 0;
      for (let hop = 0; hop < 8 && dist < AHEAD; hop++) {
        const best = this._ahead(cur);
        if (best < 0) break;
        dist += g.edgeLen[best >> 1];
        cur = best;
      }
      const a = cur !== de ? this._candIdx[cur] : -1;
      this._candAhead[k] = a >= 0 ? a : -1;
      this._waysOut(cur, this._candTee, k * TEE, a >= 0 || dist >= AHEAD);
    }
    // a junction of several nodes: the way out of it begins with a piece of a few metres, and it is the stretch
    // behind that piece which is full or empty
    for (let i = 0; i < this._pieceN; i++) {
      let cur = this._pieceDe[i];
      let to = -1;
      for (let hop = 0; hop < 4 && to < 0; hop++) {
        const o = this._ahead(cur);
        if (o < 0) break;
        cur = o;
        to = this._candIdx[cur];
      }
      this._waysOut(cur, this._pieceTo, i * TEE, to >= 0);
      if (to >= 0) this._pieceTo[i * TEE] = to;
    }
  }

  /**
   * The stretches the ways out at the end of `de` lead to, into `out[at..]` (-1: no more of them); none when it
   * goes `on` straight. Who can only turn into streets that are full already does not belong on this one either.
   */
  _waysOut(de, out, at, on) {
    const g = this.g;
    for (let i = 0; i < TEE; i++) out[at + i] = -1;
    if (on) return;
    const node = g.endNode(de);
    if (g.nodeFlags[node] & NODE.BORDER) return;
    let n = 0;
    for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
      const o = g.adj[p];
      if (o === (de ^ 1) || (g.deFlags[o] & WAY_OUT) !== WAY_OUT || this._back(de, o)) continue;
      let cur = o;
      let to = this._candIdx[cur];
      for (let hop = 0; hop < 3 && to < 0; hop++) {
        cur = this._ahead(cur);
        if (cur < 0) break;
        to = this._candIdx[cur];
      }
      // (a way out to somewhere not counted: nothing is known against it)
      if (to < 0 || n >= TEE) {
        for (let i = 0; i < TEE; i++) out[at + i] = -1;
        return;
      }
      out[at + n++] = to;
    }
  }

  /** The way on from `de` that turns least (-1: none that goes straight on). */
  _ahead(de) {
    const g = this.g;
    const node = g.endNode(de);
    let best = -1;
    let bt = AHEAD_TURN;
    for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
      const o = g.adj[p];
      if (o === (de ^ 1) || !(g.deFlags[o] & DE.DRIVE)) continue;
      const t = Math.abs(g.turn(de, o));
      if (t < bt) {
        bt = t;
        best = o;
      }
    }
    return best;
  }

  /** The blocks of the area: every candidate edge gets the block of its street, heading and square. */
  _buildBlocks() {
    const g = this.g;
    const N = this._candN;
    const A = this._bhA;
    const B = this._bhB;
    const V = this._bhV;
    V.fill(-1);
    let n = 0;
    const names = g.edgeName;
    for (let k = 0; k < N; k++) {
      const de = this._candDe[k];
      const e = de >> 1;
      const dx = g.deDirX[de];
      const dz = g.deDirZ[de];
      const dir = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 0 : 1) : dz > 0 ? 2 : 3;
      const a = g.edgeA[e];
      const b = g.edgeB[e];
      const ci = Math.floor((g.nodeX[a] + g.nodeX[b]) / (2 * BLOCK)) + 1024;
      const cj = Math.floor((g.nodeZ[a] + g.nodeZ[b]) / (2 * BLOCK)) + 1024;
      const ka = (names ? names[e] : 0) * 4 + dir;
      const kb = ci * 4096 + cj;
      let h = (Math.imul(ka, 73856093) ^ Math.imul(kb, 19349663)) & (BLOCK_HASH - 1);
      while (V[h] >= 0 && (A[h] !== ka || B[h] !== kb)) h = (h + 1) & (BLOCK_HASH - 1);
      if (V[h] < 0) {
        if (n >= BLOCKS) {
          this._candGroup[k] = BLOCKS - 1;
          continue;
        }
        V[h] = n++;
        A[h] = ka;
        B[h] = kb;
      }
      this._candGroup[k] = V[h];
    }
    this._grpN = n;
  }

  /** The weights of the candidate edges at car factor `fc`: the life.md column of the hour (cars at density 1). */
  _reweigh(fc) {
    const N = this._candN;
    let total = 0;
    for (let k = 0; k < N; k++) {
      const w = this._candPeak[k] * densityShare(this._candKind[k], fc);
      total += w;
      this._candW[k] = total;
      if (this._candNew[k]) {
        // new to the area: assume it holds what it should
        this._avg[this._candDe[k]] = w * this.density;
        this._candNew[k] = 0;
      }
    }
    this._candTotal = total;
    this._fc = fc;
    this._weighDirty = false;
  }

  /** Flow the directed edge `o` should carry at the peak, cars an hour (life.md §3.4). */
  _flowOf(o) {
    let v = this._flow[o];
    if (v < 0) {
      const lanes = Math.max(1, this.g.carLanes(o));
      v = lanes * laneFlow(this.g, o >> 1);
      const sig = this.signals;
      if (sig && sig.controls(o)) v = Math.min(v, lanes * 1800 * sig.greenShare(o) * SIGNAL_LOAD);
      if (!(v > 0)) v = 1;
      this._flow[o] = v;
    }
    return v;
  }

  /**
   * Count the cars of every block, average the counts, and work out what each block lacks or has too much of
   * and how strongly it attracts turning traffic. `dt`: seconds since the last count.
   */
  _census(dt) {
    const N = this._candN;
    const G = this._grpN;
    const cnt = this._candCnt;
    const want = this._grpWant;
    const have = this._grpHave;
    const avg = this._grpAvg;
    for (let k = 0; k < N; k++) cnt[k] = 0;
    const gh = this._gateHave;
    for (let i = 0; i < gh.length; i++) gh[i] = 0;
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      // (the queue before a raised bridge is no part of the street's traffic: counted for its barrier)
      if (c.gateQ >= 0) {
        gh[this._gateIdx.get(c.gateQ)]++;
        continue;
      }
      const k = this._candIdx[c.cur.de];
      if (k >= 0) cnt[k]++;
    }
    this._gateTargets();
    for (let j = 0; j < G; j++) want[j] = have[j] = avg[j] = 0;
    const a = 1 - Math.exp(-dt / BLOCK_AVG_S);
    const f = this.density;
    for (let k = 0; k < N; k++) {
      const de = this._candDe[k];
      const v = this._avg[de] + (cnt[k] - this._avg[de]) * a;
      this._avg[de] = v;
      const j = this._candGroup[k];
      have[j] += cnt[k];
      avg[j] += v;
      want[j] += (this._candW[k] - (k > 0 ? this._candW[k - 1] : 0)) * f;
    }
    let sur = 0;
    for (let j = 0; j < G; j++) {
      const w = want[j];
      const s = Math.min(have[j], avg[j]) - w - Math.max(BLOCK_SLACK, BLOCK_OVER * w);
      if (s > 0) sur += s;
      this._grpSur[j] = sur;
      // (half a car added to both: a lane that should hold a fifth of a car is not "five times over" with one)
      const fill = (avg[j] + 0.5) / (w + 0.5);
      avg[j] = 1 - fill; // (the average is not needed any more: the error of the block)
    }
    this._surTotal = sur;
    const on = this.spread;
    const ki = dt / GAIN_INT_S;
    for (let k = 0; k < N; k++) {
      const de = this._candDe[k];
      let err = avg[this._candGroup[k]];
      // a jam straight ahead counts as one here: what turns in would only lengthen its queue. It is handed on
      // from stretch to stretch (a little weaker each time): along an embankment the next way out may be far
      const ah = this._candAhead[k];
      if (ah >= 0) {
        const e2 = this._errAhead[this._candDe[ah]] * AHEAD_KEEP;
        if (e2 < err) err = e2;
      } else if (this._candTee[k * TEE] >= 0) {
        let e2 = -Infinity;
        for (let i = k * TEE; i < (k + 1) * TEE && this._candTee[i] >= 0; i++) e2 = Math.max(e2, this._errAhead[this._candDe[this._candTee[i]]] * AHEAD_KEEP);
        if (e2 < err) err = e2;
      }
      this._errAhead[de] = err < 0 ? err : 0;
      let it = this._gainI[de] + err * ki;
      it = it < -GAIN_INT_MAX ? -GAIN_INT_MAX : it > GAIN_INT_UP ? GAIN_INT_UP : it;
      this._gainI[de] = it;
      const x = GAIN * err + it;
      // (downwards by a law that still tells a full street from a fuller one: where all the ways out are full, a
      // plain floor sent the same share into each of them)
      const gn = x < 0 ? Math.exp(2 * x) : 1 + x;
      this._gain[de] = !on ? 1 : gn < GAIN_MIN ? GAIN_MIN : gn > GAIN_MAX ? GAIN_MAX : gn;
    }
    for (let i = 0; i < this._pieceN; i++) {
      let gn = -1;
      for (let j = i * TEE; j < (i + 1) * TEE && this._pieceTo[j] >= 0; j++) gn = Math.max(gn, this._gain[this._candDe[this._pieceTo[j]]]);
      if (gn >= 0) this._gain[this._pieceDe[i]] = gn;
    }
  }

  /**
   * Where the next car appears: an edge of the area by its weight, accepted by what its block lacks (so the
   * chance of a block is what it lacks). -1: no block lacks a car.
   */
  _pickSpawn() {
    const r = this.rng;
    if (!this.spread) return this._pickCandidate(r.next());
    let de = -1;
    for (let t = 0; t < 12; t++) {
      de = this._pickCandidate(r.next());
      if (de < 0) return -1;
      if (!this._candSpawn[this._candIdx[de]]) continue;
      const j = this._candGroup[this._candIdx[de]];
      const w = this._grpWant[j];
      // (who appears on a side street that only leads onto a full one is on the full one a few seconds later, and
      // the side street lacks a car again: the one-way ring of Кронверкский held twice its cars by that)
      if (w > 0 && r.next() * w < (w - this._grpHave[j]) * this._wayOpen(de)) {
        this._grpHave[j] += 1;
        return de;
      }
    }
    // every block tried is full: wait, unless the area as a whole is well short of its cars
    return this.cars.length < this.target * 0.85 && de >= 0 && this._candSpawn[this._candIdx[de]] ? de : -1;
  }

  /** 1 where the way on from `de` has room for more cars, towards 0 the fuller it is (see `_pickSpawn`). */
  _wayOpen(de) {
    const x = this._errAhead[de];
    return x < 0 ? Math.exp(SPAWN_AHEAD * x) : 1;
  }

  /**
   * Take one car out of sight away from a block that is over-full (on average and now): the trip ends there.
   * The car that replaces it appears where cars lack (`_pickSpawn`). @returns {boolean}
   */
  _swapOut() {
    const G = this._grpN;
    if (!(this._surTotal > 0) || G === 0) return false;
    const x = this.rng.next() * this._surTotal;
    let lo = 0;
    let hi = G - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this._grpSur[mid] < x) lo = mid + 1;
      else hi = mid;
    }
    const j = lo;
    const w = this._grpWant[j];
    if (this._grpHave[j] < w + Math.max(BLOCK_SLACK, BLOCK_OVER * w)) return false;
    let best = -1;
    let bestD = 45;
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (c.seen || c.fed || c.cur.onConn || c.gateQ >= 0) continue;
      const k = this._candIdx[c.cur.de];
      if (k < 0 || this._candGroup[k] !== j) continue;
      const d = Math.hypot(c.x - this.px, c.z - this.pz);
      if (d > bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best < 0) return false;
    this._remove(best);
    this._grpHave[j] -= 1;
    this.stats.thinned++;
    return true;
  }

  _updateTarget() {
    const fc = carFactor(this.hour, this.dayOfYear, this.weather);
    if (this._weighDirty || Math.abs(fc - this._fc) > 0.004) this._reweigh(fc);
    const f = this.density;
    this.speedFactor = weatherFactor(this.weather).speed;
    // the edges are cut by the circle only roughly: scale by the share of the area really inside
    let t = this._candTotal * f;
    this.effRadius = this.radius;
    if (t > this.capacity) {
      // fill a smaller circle at the true density rather than a thin crowd everywhere
      this.effRadius = this.radius * Math.sqrt(this.capacity / t);
      t = this.capacity;
    }
    this._census(Math.max(0.05, Math.min(2, this.time - this._censusT)));
    // (those who wait before a raised bridge are there on top of the traffic of the streets)
    let queued = 0;
    for (let i = 0; i < this._gateHave.length; i++) queued += this._gateHave[i];
    this.target = Math.min(this.capacity, Math.round(t) + queued);
    this._censusT = this.time;
    this._nearDeficit(f);
  }

  /** Count the cars on the stretches near the player and how many each one lacks (`f`: cars per weight). */
  _nearDeficit(f) {
    const N = this._nearN;
    const cnt = this._nearCount;
    for (let i = 0; i < N; i++) cnt[i] = 0;
    // a stretch's cars: those whose front is on it (index of the near list by candidate index); a car fed
    // upstream counts for the near stretches until it gets there (or for 40 s)
    let inFlight = 0;
    let have = 0;
    let standing = 0;
    for (const c of this.cars) {
      const k = this._candIdx[c.cur.de];
      // (a car fed along a way keeps counting while it is on that way, up to two minutes: else the feeding goes
      // on behind a jam upstream and only lengthens it)
      const routed = c.route !== null && c.routeI < c.routeN;
      if (c.fed && this.time - c.fedT > (routed ? 120 : 40)) c.fed = false;
      if (c.fed && routed) {
        // still on its way to the stretch it was fed for (not counted for the ones it passes)
        inFlight++;
        continue;
      }
      if (k < 0) {
        if (c.fed) inFlight++;
        continue;
      }
      // near list entries are in candidate order: binary search
      let lo = 0;
      let hi = N - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (this._nearC[mid] < k) lo = mid + 1;
        else hi = mid;
      }
      if (N > 0 && this._nearC[lo] === k) {
        cnt[lo]++;
        have++;
        if (c.v < 1) standing++;
        c.fed = false;
      } else if (c.fed) inFlight++;
    }
    let wantAll = 0;
    let wantIn = 0;
    let haveIn = 0;
    for (let i = 0; i < N; i++) {
      const k = this._nearC[i];
      const w = this._candW[k] - (k > 0 ? this._candW[k - 1] : 0);
      wantAll += w * f;
      if (this._nearInner[i]) {
        wantIn += w * f;
        haveIn += cnt[i];
      }
    }
    // feed only while the near stretches as a whole lack cars (queues at the lights hold the surplus of some),
    // or the inner ones do: then only those are fed
    const netAll = wantAll - have - inFlight;
    const netIn = wantIn - haveIn - 0.5 * inFlight;
    let net = Math.max(netAll, netIn);
    // what the inner stretches that lack cars lack: one of them may be empty while the queue on another holds
    // its cars (the stretch drained beyond a red light, right in front of the player)
    let innerMiss = 0;
    for (let i = 0; i < N; i++) {
      if (!this._nearInner[i]) continue;
      const k = this._nearC[i];
      const miss = (this._candW[k] - (k > 0 ? this._candW[k - 1] : 0)) * f - cnt[i];
      if (miss > 0.5) innerMiss += miss;
    }
    // ... those are fed as well, up to DRAINED_OVER times the share of the near stretches as a whole; cars
    // standing in the queues are not counted there (a queue packs a stretch's cars many times denser than
    // moving traffic does, and the cross street that has green turns cars into the drained stretch)
    // ... and the cars already on their way there cover what they lack (also when a jam holds them up)
    const moving = have - standing + inFlight;
    const drained = net < 1 && innerMiss - inFlight >= 1.5 && moving < wantAll * DRAINED_OVER;
    if (drained) net = Math.min(innerMiss - inFlight, wantAll * DRAINED_OVER - moving);
    // (fed then only by ways that have green now: a car fed behind a red light would only join the queue)
    this._drainFeed = drained;
    const innerOnly = netIn >= 1 || drained;
    let total = 0;
    for (let i = 0; i < N; i++) {
      const k = this._nearC[i];
      const w = this._candW[k] - (k > 0 ? this._candW[k - 1] : 0);
      // a stretch lacks a car when it should hold at least half a car more than it does (less so where the car
      // would only go on to a full street)
      const miss = (w * f - cnt[i]) * this._wayOpen(this._candDe[k]);
      if (miss > 0.5 && (!innerOnly || this._nearInner[i])) total += miss;
      this._defW[i] = total;
    }
    if (total <= 0 && net >= NIGHT_NET) {
      // at night no stretch should hold half a car, yet the street as a whole lacks one: any stretch that lacks
      // a part of a car may get it
      for (let i = 0; i < N; i++) {
        const k = this._nearC[i];
        const miss = (this._candW[k] - (k > 0 ? this._candW[k - 1] : 0)) * f - cnt[i];
        if (miss > 0) total += miss;
        this._defW[i] = total;
      }
      this._defTotal = total;
    } else this._defTotal = net >= 1 ? total : 0;
    this._netMissing = net;
    this.stats.nearMissing = Math.round(net);
  }

  /** A node where only yard entries and service roads join the street of edge `e` (nothing to stop for). */
  _minorNode(node, e) {
    const g = this.g;
    const name = g.edgeName[e];
    let streets = 0;
    for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
      const o = g.adj[p] >> 1;
      if (o === e) continue;
      if (g.edgeName[o] === name) streets++;
      else if (g.classRank[g.edgeClass[o]] > 1 && ((g.deFlags[2 * o] | g.deFlags[2 * o + 1]) & DE.DRIVE)) return false;
    }
    return streets === 1 && !(this.signals && this.signals.data && this.signals.data.nodeCtl && this.signals.data.nodeCtl[node] >= 0);
  }

  /* ------------------------------------------------------------------------------------------- spawning */

  _pickCandidate(u) {
    const W = this._candW;
    const n = this._candN;
    if (n === 0) return -1;
    const x = u * this._candTotal;
    let lo = 0;
    let hi = n - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (W[mid] < x) lo = mid + 1;
      else hi = mid;
    }
    return this._candDe[lo];
  }

  _alloc() {
    const c = this._pool.pop() || new Car(this.g);
    return c;
  }

  /**
   * Try to put one car somewhere in the area (or on `forceDe`, out of sight and at least `minD` from the
   * player; with `ahead`, only where the way on along that stretch comes into sight). @returns {boolean}
   */
  _spawnOne(initial, forceDe = -1, minD = 0, ahead = false) {
    const g = this.g;
    const r = this.rng;
    let de = forceDe >= 0 ? forceDe : initial ? this._pickCandidate(r.next()) : this._pickSpawn();
    for (let t = 0; t < 4 && initial && forceDe < 0 && de >= 0 && !this._candSpawn[this._candIdx[de]]; t++) de = this._pickCandidate(r.next());
    if (de < 0) return false;
    if (this._skipNear && this._isNear[this._candIdx[de]]) return false;
    // (the way to a raised bridge fills by those who drive up to it, and its far side stays empty)
    if (this._gateClosed(de) && !this._toQueue) return false;
    const lanes = g.carLanes(de);
    const lane = lanes > 1 ? r.int(0, lanes - 1) : 0;
    let look = pickMovingVehicle(r, {
      hour: this.hour,
      dayOfYear: this.dayOfYear,
      wetness: this.wetness,
      tier: streetTier(g, de >> 1),
      nevsky: theCity().streets.isMain(g.nameOf(de >> 1)),
    });
    // the one on a call comes in on a main street, from out of sight
    const call = this._urgentDue && !initial && forceDe < 0 && streetTier(g, de >> 1) <= 'B';
    if (call) look = pickUrgentVehicle(r, { dayOfYear: this.dayOfYear, wetness: this.wetness });
    const body = BODY[look.type];
    const L = body.L;
    const s0 = g.laneStart(de) + L + 1;
    const s1 = g.stopS(de) - 4;
    if (s1 <= s0) return false;
    const s = r.range(s0, s1);
    g.sample(de, s, g.laneOffset(de, lane), _S, 1);
    const d = Math.hypot(_S.x - this.cx, _S.z - this.cz);
    if (d > (forceDe >= 0 ? this.effRadius * 1.2 : this.effRadius)) return false;
    if (minD > 0 && Math.hypot(_S.x - this.px, _S.z - this.pz) < minD) return false;
    if (!initial && this.isVisible && this.isVisible(_S.x, _S.y, _S.z) && !this._hidden(_S.x - _S.hx * (L / 2), _S.y, _S.z - _S.hz * (L / 2), _S.hx, _S.hz, L)) return false;
    // fed for the part of the stretch in sight: a car put down beyond that part (behind the player, say) would
    // count for the stretch and drive away unseen
    if (ahead && !this._seenAhead(de, lane, s, s1 + 4)) return false;
    // room: nobody from L + 8 m behind to 8 m ahead, in this lane
    const back = L + 8;
    if (this.occ.leader(de, lane, s - back, -1, _info)) {
      const rear = _info.gap + (s - back);
      if (rear < s + 8) return false;
      // a car fed for a drained stretch does not join a standing queue: it would not get there
      if (this._drainFeed && forceDe >= 0 && rear < s + 40 && _info.speed < 1.5) return false;
    }
    // and no car of mine (other edges, other lanes) where its body would stand
    if (!this._bodyFree(L, body.W)) return false;
    const c = this._addCar(de, lane, s, look);
    if (call) {
      c.urgent = true;
      c.T *= 0.6;
      this._urgentDue = false;
      this._urgentT = r.range(URGENT_EVERY[0], URGENT_EVERY[1]);
      this.stats.urgentRuns++;
    }
    // starting speed: what the gap ahead allows
    const vmax = this._vmax(c);
    let v = vmax * r.range(0.5, 0.9);
    if (this.occ.leader(de, lane, s, c.id, _info)) v = Math.min(v, Math.max(0, (_info.gap - S0) / 2));
    c.v = initial ? v : Math.min(v, 6);
    c.cur.report(this.occ, c.id, c.v);
    if (this.onSpawn) this.onSpawn(c);
    return true;
  }

  /** No car of mine where a body of L x W would stand with its front bumper at the sampled `_S`? */
  _bodyFree(L, W) {
    const hx = _S.hx;
    const hz = _S.hz;
    const x = _S.x - hx * (L / 2);
    const z = _S.z - hz * (L / 2);
    const probe = this._probe;
    probe.x = x;
    probe.z = z;
    probe.bx = hx;
    probe.bz = hz;
    probe.L = L + 4;
    probe.W = W + 0.6;
    for (let i = 0; i < this.cars.length; i++) {
      const o = this.cars[i];
      if (Math.abs(o.x - x) > 14 || Math.abs(o.z - z) > 14) continue;
      if (carsOverlap(probe, o, 0)) return false;
    }
    return true;
  }

  /** Room for a vehicle of L x W with its front at `s` of a lane, out of sight (for roles.js)? */
  _roomAt(de, lane, s, L, W) {
    const g = this.g;
    g.sample(de, s, g.laneOffset(de, lane), _S, 1);
    if (this.isVisible && this.isVisible(_S.x, _S.y, _S.z) && !this._hidden(_S.x - _S.hx * (L / 2), _S.y, _S.z - _S.hz * (L / 2), _S.hx, _S.hz, L)) return false;
    const back = L + 6;
    if (this.occ.leader(de, lane, s - back, -1, _info) && _info.gap - back < 6) return false;
    return this._bodyFree(L, W);
  }

  /** True when some point of lane `lane` of `de` from `s0` on to `s1` is in sight (sampled every 12 m). */
  _seenAhead(de, lane, s0, s1) {
    if (!this.isVisible) return false;
    const g = this.g;
    const off = g.laneOffset(de, lane);
    for (let q = s0 + 6; q <= s1; q += 12) {
      g.sample(de, q, off, _S2, 1);
      if (this.isVisible(_S2.x, _S2.y, _S2.z)) return true;
    }
    return false;
  }

  /**
   * A new car standing on lane `lane` of `de` with its front bumper at `s` (speed 0: set `c.v` and report it).
   * The caller has checked the room. @returns {Car}
   */
  _addCar(de, lane, s, look) {
    const r = this.rng;
    const body = BODY[look.type];
    const L = body.L;
    const c = this._alloc();
    c.look = look;
    c.type = look.type;
    c.L = L;
    c.W = body.W;
    c.wb = body.wb;
    c.rw = body.rw;
    c.cls = body.cls === 'car' || body.cls === 'moto' ? 0 : body.cls === 'van' ? 1 : 2;
    c.dRA = L / 2 + rearAxleZ(body);
    c.serial = ++this._serial;
    c.seed = r.next();
    // drivers differ: desired speed, headway, acceleration (vans and trucks are slower)
    c.v0f = r.range(0.88, 1.12) * (c.cls === 2 ? 0.85 : 1);
    c.T = r.range(0.9, 1.5);
    c.aMax = c.cls === 0 ? r.range(1.4, 2.2) : r.range(1.0, 1.4);
    if (body.cls === 'moto') c.aMax *= 1.35;
    c.idle();
    c.main = body.cls === 'bus';
    c.cur.offset = c.offTo = this._yardShift(de);
    c.cur.offsetTo = NaN;
    /** On a yard driveway beside its row of parked cars (`yardShift`). */
    c.yard = c.offTo !== 0;
    c.zebraYield = r.next() < 0.85;
    c.id = this.occ.add(MOVER.CAR, L, body.W);
    this._byId[c.id] = c;
    c.cur.place(de, lane, s);
    c.cur.ahead = null;
    c.wantLane = -1;
    c.laneT = r.range(0, 2);
    c.shortT = 0;
    c.lanes = 0;
    c.commitDe = -1;
    c.lightOff = -1;
    c.stoppedAt = -1;
    c.vTurn = 99;
    c.turnSign = 0;
    c.leaving = false;
    c.wait = 0;
    c.gateQ = -1;
    c.gatePass = -1;
    /** On a call: light bar and siren, faster than the street, the cars ahead make way. */
    c.urgent = false;
    c.redRun = -1;
    c.playerWait = 0;
    c.stall = 0;
    c.hornT = 0;
    c.held = 0;
    c.age = 0;
    c.geoWait = 0;
    c.geoBig = null;
    c.thruT = 0;
    c.backing = 0;
    c.backFor = -1;
    c.backBig = null;
    c.backN = 0;
    c.seen = false;
    c.fed = false;
    c.fedT = 0;
    c.routeN = 0;
    c.routeI = 0;
    c.next2 = -1;
    c.thruN = 0;
    c.waitIn = -1;
    c.fromDe = -1;
    c.steer = 0;
    c.bike = BODY[look.type].cls === 'moto';
    c.lean = 0;
    c.spin = r.next() * 6.28;
    c.v = 0;
    c.acc = 0;
    c.cur.report(this.occ, c.id, c.v);
    c.cur.sample(_S);
    c.fx = _S.x;
    c.fy = _S.y;
    c.fz = _S.z;
    c.hx = _S.hx;
    c.hz = _S.hz;
    c.rx = _S.x - _S.hx * c.dRA;
    c.rz = _S.z - _S.hz * c.dRA;
    this._pose(c, 0, 0);
    resetTrail(c);
    this.cars.push(c);
    this.stats.spawned++;
    return c;
  }

  /** Is a body the player's view cone holds hidden behind a house? (`isOccluded`, within the step's budget) */
  _hidden(x, y, z, hx, hz, L) {
    if (!this.isOccluded || this._occBudget <= 0) return false;
    this._occBudget--;
    this.stats.occTests++;
    if (!this.isOccluded(x, y, z, hx, hz, L)) return false;
    this.stats.occHidden++;
    return true;
  }

  /**
   * Arrival: the stretches near the player get their cars at once, at the density of the hour (`f`: cars per
   * weight), on the lanes a car may start in. Where the light ahead shows red or amber the lane's cars stand in a
   * queue from the stop line; elsewhere they are spread along the lane, each at the speed its gap and the stop
   * line allow (so nobody brakes hard on the first frame). Clear of the player on foot and of the cars there.
   * With `fresh`, only the stretches that have just come near (the player flies fast: `FAST_V`) get what they
   * lack: nobody watches a car appear 200 m ahead at that speed, and the street is full when the player lands.
   * @returns {number} cars placed
   */
  _fillNear(f, fresh = false) {
    const g = this.g;
    const r = this.rng;
    const sig = this.signals;
    let placed = 0;
    const cnt = this._candCnt;
    if (fresh) {
      for (let k = 0; k < this._candN; k++) cnt[k] = 0;
      for (let i = 0; i < this.cars.length; i++) {
        const k = this._candIdx[this.cars[i].cur.de];
        if (k >= 0) cnt[k]++;
      }
    }
    for (let i = 0; i < this._nearN; i++) {
      if (fresh && !this._nearFresh[i]) continue;
      const k = this._nearC[i];
      const de = this._candDe[k];
      let want = (this._candW[k] - (k > 0 ? this._candW[k - 1] : 0)) * f;
      if (fresh) want -= cnt[k];
      if (want <= 0 || this._gateClosed(de)) continue;
      const lanes = g.carLanes(de);
      if (lanes <= 0) continue;
      const share = want / lanes;
      const st = sig ? sig.vehicle(de) : LIGHT.NONE;
      const red = st === LIGHT.RED || st === LIGHT.RED_AMBER || st === LIGHT.AMBER;
      // the first front bumper stands short of the stop line (and of the curves of other approaches)
      const sTop = g.stopS(de) - this._setback(de) - 0.3;
      const sMin = g.laneStart(de) + 0.5;
      const tier = streetTier(g, de >> 1);
      const nevsky = theCity().streets.isMain(g.nameOf(de >> 1));
      for (let lane = 0; lane < lanes; lane++) {
        let n = Math.floor(share + r.next());
        if (n <= 0) continue;
        // free road: n equal slots along the lane, a car somewhere in each; red: a queue at the stop line
        const slot = (sTop - sMin) / n;
        let front = red ? sTop - r.range(0, 0.8) : sTop - r.range(0, Math.max(0, slot - 6));
        for (let q = 0; q < n; q++) {
          const look = pickMovingVehicle(r, { hour: this.hour, dayOfYear: this.dayOfYear, wetness: this.wetness, tier, nevsky });
          const body = BODY[look.type];
          const L = body.L;
          if (front - L < sMin) break;
          const s = front;
          // where the next one's front will stand (also when this slot is skipped)
          front = red ? s - L - r.range(QUEUE_GAP[0], QUEUE_GAP[1]) : Math.min(s - L - S0 - 1.5, sTop - slot * (q + 1) - r.range(0, Math.max(0, slot - L - S0 - 1.5)));
          g.sample(de, s, g.laneOffset(de, lane), _S, 1);
          const x = _S.x - _S.hx * (L / 2);
          const z = _S.z - _S.hz * (L / 2);
          if (this.playerOn && Math.hypot(x - this.px, z - this.pz) < FILL_PLAYER_CLEAR + L / 2) continue;
          // room in the lane (a car already there, a bus of another system) and nothing of mine in the way
          if (this.occ.leader(de, lane, s - L - 1.5, -1, _info) && _info.gap < L + 1.5 + 1) continue;
          // (not right behind somebody parked for good: no room to pull out)
          if (this.occ.leader(de, lane, s, -1, _info) && _info.gap < PASS_MIN + 2 && this._parked(_info.id)) continue;
          const probe = this._probe;
          probe.x = x;
          probe.z = z;
          probe.bx = _S.hx;
          probe.bz = _S.hz;
          probe.L = L + 1;
          probe.W = body.W + 0.3;
          let hit = false;
          for (let m = 0; m < this.cars.length && !hit; m++) {
            const o = this.cars[m];
            if (Math.abs(o.x - x) > 12 || Math.abs(o.z - z) > 12) continue;
            if (carsOverlap(probe, o, 0)) hit = true;
          }
          if (hit) continue;
          const c = this._addCar(de, lane, s, look);
          if (!red) {
            // the speed the gap allows (IDM equilibrium: gap = S0 + v T), and stopping at the line if need be
            let v = this._vmax(c) * r.range(0.7, 0.95);
            if (this.occ.leader(de, lane, s, c.id, _info)) v = Math.min(v, Math.max(0, (_info.gap - S0) / c.T), _info.speed + Math.max(0, _info.gap - S0) / 3);
            const toStop = sTop - s;
            if (st !== LIGHT.GREEN) v = Math.min(v, Math.sqrt(2 * B_COMF * Math.max(0, toStop)));
            c.v = v;
            c.cur.report(this.occ, c.id, c.v);
          }
          if (this.onSpawn) this.onSpawn(c);
          placed++;
        }
      }
    }
    this.stats.filled += placed;
    return placed;
  }

  /**
   * Feed a stretch near the player that lacks cars: a car on it where that is out of sight, else upstream on
   * the straight way in. @returns {boolean} a car appeared
   */
  _feed() {
    const g = this.g;
    const r = this.rng;
    const N = this._nearN;
    if (N === 0 || this._defTotal <= 0) return false;
    // which stretch: weighted by what it lacks
    const x = r.next() * this._defTotal;
    let lo = 0;
    let hi = N - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this._defW[mid] < x) lo = mid + 1;
      else hi = mid;
    }
    const de0 = this._candDe[this._nearC[lo]];
    // a stretch partly in sight is fed where its cars then drive into sight
    const ahead0 = this._seenAhead(de0, 0, g.laneStart(de0) - 6, g.stopS(de0));
    for (let t = 0; t < 2; t++) if (this._spawnOne(false, de0, FEED_MIN_D, ahead0)) return true;
    // upstream: the drivable ways into it, breadth first, at each node the straightest first; at lights an
    // approach that has green now comes first (a turn in from the cross street while the avenue behind waits at
    // red: else the car would only join that queue)
    const qDe = this._fqDe;
    const qPar = this._fqPar;
    const qHop = this._fqHop;
    const qDist = this._fqDist;
    const qScore = this._fqScore;
    const sig = this.signals;
    qDe[0] = de0;
    qPar[0] = -1;
    qHop[0] = 0;
    qDist[0] = 0;
    let tail = 1;
    for (let head = 0; head < tail; head++) {
      const de = qDe[head];
      if (head > 0 && this._spawnOne(false, de, FEED_MIN_D)) {
        // the way to the stretch it was fed for: the edges after this one, up to the stretch
        const c = this.cars[this.cars.length - 1];
        const n = qHop[head];
        if (!c.route || c.route.length < FEED_HOPS) c.route = new Int32Array(FEED_HOPS);
        for (let k = qPar[head], q = 0; k >= 0; k = qPar[k], q++) c.route[q] = qDe[k];
        c.routeN = n;
        c.routeI = 0;
        return true;
      }
      if (qHop[head] >= FEED_HOPS || qDist[head] >= FEED_UPSTREAM) continue;
      const node = g.startNode(de);
      const first = tail;
      for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1] && tail < FEED_EDGES; p++) {
        const inc = g.adj[p] ^ 1;
        if (inc === (de ^ 1) || inc === de) continue;
        const f = g.deFlags[inc];
        if (!(f & DE.DRIVE) || !(f & DE.PUBLIC) || g.carLanes(inc) <= 0) continue;
        if (g.edgeFlags[inc >> 1] & (EDGE.PRIVATE | EDGE.GATED)) continue;
        const tn = Math.abs(g.turn(inc, de));
        const st = sig ? sig.vehicle(inc) : LIGHT.NONE;
        const stop = st === LIGHT.RED || st === LIGHT.RED_AMBER || st === LIGHT.AMBER;
        if (tn > 2.2 || this._badLeft(inc, de)) continue;
        if (stop && this._drainFeed) continue;
        let seen = false;
        for (let k = 0; k < tail && !seen; k++) seen = qDe[k] === inc;
        if (seen) continue;
        // in order of score (insertion among this node's ways in)
        const score = tn + (stop ? 3 : 0);
        let k = tail++;
        while (k > first && qScore[k - 1] > score) {
          qDe[k] = qDe[k - 1];
          qScore[k] = qScore[k - 1];
          k--;
        }
        qDe[k] = inc;
        qScore[k] = score;
      }
      for (let k = first; k < tail; k++) {
        qPar[k] = head;
        qHop[k] = qHop[head] + 1;
        qDist[k] = qDist[head] + g.edgeLen[qDe[k] >> 1];
      }
    }
    return false;
  }

  _remove(i) {
    const c = this.cars[i];
    if (this.onRemove) this.onRemove(c);
    this.occ.remove(c.id);
    this._byId[c.id] = null;
    c.id = -1;
    const last = this.cars.pop();
    if (i < this.cars.length) this.cars[i] = last;
    this._pool.push(c);
    this.stats.removed++;
  }

  /**
   * Take the cars off a stretch of a lane, `s0`..`s1` metres along `de` (their fronts or rears in it): somebody is
   * put down there at an arrival, before the player has looked round (traffic.js `setWeddings`).
   */
  clearStretch(de, lane, s0, s1) {
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const c = this.cars[i];
      const k = c.cur;
      if (k.occDe !== de || (k.occLane !== lane && k.fromLane !== lane)) continue;
      if (k.occS > s0 && k.occS - c.L < s1) this._remove(i);
    }
  }

  /** Remove every car (settings change, dispose). */
  clear() {
    while (this.cars.length) this._remove(this.cars.length - 1);
    this._initial = true;
  }

  /* -------------------------------------------------------------------------------------------- driving */

  _vmax(c) {
    const g = this.g;
    const de = c.cur.onConn ? c.cur.next : c.cur.de;
    let v = g.edgeSpeed[de >> 1] || 8.3;
    const k = g.className(de >> 1);
    if (k === 'living_street') v = Math.min(v, 5.5);
    else if (k === 'service') v = Math.min(v, 6);
    else if (k === 'residential' || k === 'unclassified') v = Math.min(v, 11);
    v *= c.v0f * this.speedFactor;
    if (c.urgent) v = Math.min(22, v * URGENT_V);
    if (c.vCap > 0) v = Math.min(v, c.vCap);
    if (c.cur.onConn) v = Math.min(v, c.vTurn);
    return v;
  }

  /** The interaction term of the IDM for an obstacle `gap` metres ahead moving at `vl` (add the free term). */
  _idm(c, v, gap, vl) {
    const dv = v - vl;
    const sStar = S0 + Math.max(0, v * c.T + (v * dv) / (2 * Math.sqrt(c.aMax * B_COMF)));
    const s = Math.max(gap, 0.05);
    return -c.aMax * (sStar / s) * (sStar / s);
  }

  /**
   * The interaction term for a place to stop at, `gap` metres ahead (a line, a kerb, the barrier of a bridge). The
   * IDM answers a line that appears late with the square of the braking it takes (4 m/s² needed, 8 given): a car
   * stands on its nose and then creeps up. A driver brakes evenly to the line: a sixth more than it takes.
   */
  _idmStop(c, v, gap) {
    const need = (v * v) / (2 * Math.max(0.3, gap - 0.5));
    return Math.max(this._idm(c, v, gap + S0 * 0.75, 0), -c.aMax - Math.max(B_COMF, need * 1.17));
  }

  /**
   * The acceleration (all of it, with the free term `aFree`) of a driver who has to stop `gap` metres ahead: no
   * harder than the distance asks for.
   */
  _toStop(aFree, c, v, gap) {
    const need = (v * v) / (2 * Math.max(0.3, gap - 0.5));
    return Math.max(aFree + this._idm(c, v, gap + S0 * 0.75, 0), -Math.max(B_COMF, need * 1.17));
  }

  /**
   * The acceleration of a driver behind somebody `gap` metres ahead who drives at `vl` and changes that by `al`
   * (0 unknown). The IDM alone answers a gap that is suddenly small (somebody has changed into the lane, two lanes
   * have merged) with an emergency stop, even when the one ahead is no slower: the car stood on its nose for a
   * second and jumped off again. A driver brakes as hard as it takes to match the speed before he is there (or to
   * stop where the one ahead will stop, when that one is braking himself) and lets the gap grow again gently.
   */
  _follow(aFree, c, v, gap, vl, al) {
    const a = aFree + this._idm(c, v, gap, vl);
    if (a > -B_COMF) return a;
    const s = Math.max(0.3, gap - Math.min(1.2, gap * 0.4));
    let need = v > vl ? ((v - vl) * (v - vl)) / (2 * s) : 0;
    if (al < -0.3) need = Math.max(need, (v * v) / (2 * (s + (vl * vl) / (-2 * al))));
    // (beside somebody who comes into the same lane: off, until he is past. Who stands has nothing to brake: at
    // v = 0 the share of the gap is 0 / 0, and a car with no acceleration never moves and never backs up again)
    const open = v <= 0 ? 0 : gap < 0 && v > 0.7 * vl ? 2.5 : gap < v * OPEN_T ? 1 - Math.max(0, gap) / (v * OPEN_T) : 0;
    return Math.max(a, -Math.max(B_COMF, need * 1.17 + open));
  }

  /** Choose where to go at the end of the edge, and the lane for it. */
  _choose(c) {
    const g = this.g;
    const cur = c.cur;
    // no pull back into the area: a pull concentrates the flows on the middle, where the player is, and jams
    // it; cars that drive out are recycled into the area instead (at the true density, out of sight)
    const a = this._areaCb;
    a.cx = this.cx;
    a.cz = this.cz;
    a.radius = this.pull ? this.effRadius * 3 : 0;
    a.weigh = this.spread ? (c.main ? this._weighMain : this._weigh) : null;
    let nx = this._routeNext(c, cur.de);
    if (nx >= 0 && this._tightTurn(c, c.fromDe, cur.de, nx)) {
      c.routeN = 0;
      nx = -1;
    }
    if (nx < 0 && c.straight) nx = this.roles.straightOn(c, cur.de);
    const routed = nx >= 0;
    for (let tries = 0; ; tries++) {
      if (!routed) {
        nx = this._roll(cur.de, a, c, c.fromDe, cur.toEnd());
      }
      if (nx < 0) {
        c.leaving = true;
        return;
      }
      cur.setNext(nx);
      this._planThru(c, nx);
      // ... nor through the gap in the median or round the middle of a junction (two left turns over short
      // links): two such drivers at the heads of the opposite queues would wait for each other for ever
      if (routed || tries >= 3 || c.thruN === 0 || !this._back(cur.de, c.thru[c.thruN - 1])) break;
    }
    this._planLane(c);
  }

  /**
   * A way on from the end of `de` (reached from `from`, -1 unknown) by the flows, without a U-turn or a left turn
   * nobody can make, if there is one. `room`: metres to the end of `de` (a turn needs the room to brake for it).
   */
  _roll(de, a, c, from, room = Infinity) {
    const nx = this._rollAny(de, a, c, from);
    if (nx < 0 || room > 60) return nx;
    // (a turn chosen a few metres before it, when the lane or the way has just changed: nobody turns off there)
    const t = Math.abs(this.g.turn(de, nx));
    if (t < 0.35) return nx;
    const vt = this._turnSpeed(de, nx, t);
    if (c.v * c.v - vt * vt < 2 * LATE_TURN * Math.max(0.5, room)) return nx;
    const o = this._straight(de);
    return o >= 0 && (this.g.deFlags[o] & WAY_OUT) === WAY_OUT && Math.abs(this.g.turn(de, o)) < t ? o : nx;
  }

  _rollAny(de, a, c, from) {
    let nx = this.router.nextRandom(de, this.rng.next(), a);
    for (let k = 0; k < 5 && nx >= 0 && (Math.abs(this.g.turn(de, nx)) > 2.5 || this._badLeft(de, nx) || this._tightTurn(c, from, de, nx) || this._hairpin(de, nx)); k++) nx = this.router.nextRandom(de, this.rng.next(), a);
    if (nx >= 0 && this._badLeft(de, nx)) {
      const o = this._straight(de);
      if (o >= 0 && this.g.deFlags[o] & DE.THROUGH && (!this._badLeft(de, o) || (this.g.turn(de, nx) < -2.1 && this.g.turn(de, o) > -2.1))) nx = o;
    } else if (nx >= 0 && (this._tightTurn(c, from, de, nx) || this._hairpin(de, nx))) {
      const o = this._straight(de);
      if (o >= 0 && this.g.deFlags[o] & DE.THROUGH && !this._badLeft(de, o) && !this._tightTurn(c, from, de, o) && !this._hairpin(de, o)) nx = o;
    }
    return nx;
  }

  /**
   * Would `c` have to turn round in less room than it needs: back along the other carriageway over the short link
   * `de` it came onto from `from`, or over the short link `nx`, which leads nowhere else?
   */
  _tightTurn(c, from, de, nx) {
    const g = this.g;
    if (from >= 0 && g.edgeLen[de >> 1] < U_LINK && g.endNode(from) === g.startNode(de) && this._roundLink(c, from, de, nx)) return true;
    if (g.edgeLen[nx >> 1] >= U_LINK) return false;
    const node = g.endNode(nx);
    let back = false;
    for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
      const o = g.adj[p];
      if (o === (nx ^ 1) || !(g.deFlags[o] & DE.PUBLIC)) continue;
      if (!this._roundLink(c, de, nx, o)) return false;
      back = true;
    }
    return back;
  }

  /**
   * A sharp turn between two pieces so short, or so close to each other, that the curve from lane to lane is tighter
   * than any car turns, or begins behind its nose (right from the 1-я линия onto Университетская набережная over the
   * far node, when the slip road before it goes there): the body slid backwards round it, through who waited there.
   */
  _hairpin(de, nx) {
    const g = this.g;
    const t = Math.abs(g.turn(de, nx));
    if (t < HAIRPIN) return false;
    const key = de * g.edgeCount * 2 + nx;
    let v = this._hairpins.get(key);
    if (v === undefined) {
      v = true;
      const mask = g.lanesToward(de, nx);
      for (let l = 0, n = g.deLanes[de]; l < n && v; l++) {
        if (!((mask >> l) & 1)) continue;
        g.sample(de, g.laneEnd(de), g.laneOffset(de, l), _S, 0);
        g.sample(nx, g.laneStart(nx), g.laneOffset(nx, g.laneInto(de, l, nx)), _S2, 0);
        const dx = _S2.x - _S.x;
        const dz = _S2.z - _S.z;
        if (dx * _S.hx + dz * _S.hz > 0 && Math.hypot(dx, dz) > 2 * HAIRPIN_R * Math.sin(t / 2)) v = false;
      }
      this._hairpins.set(key, v);
    }
    return v;
  }

  /** Is `from -> link -> out` a turn back to the left, tighter than the turning circle of `c`? */
  _roundLink(c, from, link, out) {
    const g = this.g;
    if (!this._back(from, out) || g.turn(from, link) > -0.6 || g.turn(link, out) > -0.6) return false;
    const a = g.startNode(link);
    const b = g.endNode(link);
    const across = Math.abs((g.nodeX[b] - g.nodeX[a]) * g.deDirZ[out] - (g.nodeZ[b] - g.nodeZ[a]) * g.deDirX[out]);
    return across - (g.edgeWidth[from >> 1] + g.edgeWidth[out >> 1]) / 2 + 3.4 < U_ROOM[c.cls];
  }

  /**
   * A left turn between the carriageways of a junction with no room to stand there while the oncoming traffic,
   * which has green at the same time, comes by: who tried it would be left across the way of the cross street
   * when the lights change. On such junctions (Nevsky with Sadovaya, Liteyny...) the signs forbid it too.
   */
  _badLeft(de, nx) {
    const t = this.g.turn(de, nx);
    if (t >= -0.6) return false;
    // (nor back round the middle of a square: over the turning link of площадь Восстания)
    if (t < -2.1 && this.signals && this.signals.inner(de)) return true;
    return this._noRoom(de) || this._noRoom(nx);
  }

  /** Is `de` a link inside a signalled junction with no room for a car to stand on? Cached. */
  _noRoom(de) {
    let v = this._tight[de];
    if (v < 0) {
      const g = this.g;
      const sig = this.signals;
      v = sig && sig.inner(de) && g.stopS(de) - g.laneStart(de) < 4.6 + WAIT_IN ? 1 : 0;
      this._tight[de] = v;
    }
    return v === 1;
  }

  /** Does `out` lead back the way `de` came (a U-turn between the two)? */
  _back(de, out) {
    const g = this.g;
    return g.deDirX[de ^ 1] * g.deDirX[out] + g.deDirZ[de ^ 1] * g.deDirZ[out] > 0.7;
  }

  /**
   * The way on beyond `nx` through a junction drawn as several nodes (its inner links, to the first edge out
   * of it) and over an edge too short to wait on: chosen now, so that the car enters only when it can drive out
   * of the junction (`_stopDistance`). Fills `c.thru`; `c.next2` is its first edge.
   */
  _planThru(c, nx) {
    const g = this.g;
    const sig = this.signals;
    const a = this._areaCb;
    c.thruN = 0;
    let e = nx;
    let from = c.cur.de;
    let d = c.cur.toEnd();
    while (c.thruN < THRU_MAX && !(g.nodeFlags[g.endNode(e)] & NODE.BORDER) && ((sig && sig.inner(e)) || (c.thruN === 0 && this._short(e, c.L)))) {
      d += g.edgeLen[e >> 1];
      const n2 = this._onward(c, from, e, a, d);
      if (n2 < 0) break;
      c.thru[c.thruN++] = n2;
      from = e;
      e = n2;
    }
    c.next2 = c.thruN > 0 ? c.thru[0] : -1;
    c.known = 0;
  }

  /** The way of `c` on from the end of `e`, reached from `from`: its route, straight on, or by the flows. */
  _onward(c, from, e, a, room) {
    let n = this._routeNext(c, e);
    if (n >= 0 && this._tightTurn(c, from, e, n)) {
      c.routeN = 0;
      n = -1;
    }
    if (n < 0 && c.straight) n = this.roles.straightOn(c, e);
    return n < 0 ? this._roll(e, a, c, from, room) : n;
  }

  /** Choose the way on until it is known for `KNOWN` metres. */
  _extend(c) {
    const g = this.g;
    const cur = c.cur;
    const a = this._areaCb;
    a.cx = this.cx;
    a.cz = this.cz;
    a.radius = this.pull ? this.effRadius * 3 : 0;
    a.weigh = this.spread ? (c.main ? this._weighMain : this._weigh) : null;
    let from = cur.de;
    let e = cur.next;
    let d = (cur.onConn ? cur.conn.length - cur.d : cur.toEnd()) + g.edgeLen[e >> 1];
    if (c.thruN > 0 && g.startNode(c.thru[0]) !== g.endNode(e)) c.thruN = 0;
    for (let i = 0; i < c.thruN; i++) {
      from = e;
      e = c.thru[i];
      d += g.edgeLen[e >> 1];
    }
    const had = c.thruN;
    while (d < KNOWN && c.thruN < THRU_MAX && !(g.nodeFlags[g.endNode(e)] & NODE.BORDER)) {
      const n = this._onward(c, from, e, a, d);
      if (n < 0) break;
      c.thru[c.thruN++] = n;
      from = e;
      e = n;
      d += g.edgeLen[e >> 1];
    }
    c.known = c.thruN < THRU_MAX ? Math.max(d, KNOWN + 1) : Infinity;
    if (had === 0 && c.thruN > 0) {
      c.next2 = c.thru[0];
      // (in time for the lane that leads on from there)
      if (!cur.onConn && g.edgeLen[cur.next >> 1] < LANE_KNOWN && cur.toEnd() > 12) this._planLane(c);
    }
  }

  /** The next edge of a fed car's way after `de` (-1: no way, or it no longer fits: then it is dropped). */
  _routeNext(c, de) {
    if (c.routeI >= c.routeN) return -1;
    const g = this.g;
    const nx = c.route[c.routeI];
    const f = g.deFlags[nx];
    if (g.startNode(nx) !== g.endNode(de) || nx === (de ^ 1) || !(f & DE.DRIVE) || !(f & DE.PUBLIC)) {
      c.routeN = 0;
      return -1;
    }
    c.routeI++;
    return nx;
  }

  /** How far off its lane a car drives beside the row of parked cars of a yard. */
  _yardShift(de) {
    return yardShift(this.g, de);
  }

  /** Speed through the turn of `at` radians from `de` into `nx`, m/s. */
  _turnSpeed(de, nx, at) {
    const g = this.g;
    const leg = Math.max(2, 0.5 * (g.deTrim[de] + g.laneStart(nx)));
    const R = Math.max(3.5, leg / Math.tan(Math.min(at, 2.6) / 2));
    return Math.max(2.5, Math.sqrt(A_LAT * R));
  }

  _planLane(c) {
    const g = this.g;
    const cur = c.cur;
    const de = cur.de;
    const nx = cur.next;
    const t = g.turn(de, nx);
    c.turnSign = t > 0.5 ? 1 : t < -0.5 ? -1 : 0;
    // speed through the turn from the curve's radius (the legs to and from the node)
    const at = Math.abs(t);
    if (at < 0.2) c.vTurn = 99;
    else {
      c.vTurn = this._turnSpeed(de, nx, at);
    }
    // the lane for the move, keeping out of a bus lane unless turning right from it
    let mask = g.lanesToward(de, nx);
    if (g.busLane(de) && c.turnSign <= 0) {
      const m2 = mask & ~(1 << (g.deLanes[de] - 1));
      if (m2) mask = m2;
    }
    // ... and one that leads on into the move after it (through a junction of several nodes: who turns left
    // inside it takes the left lane before it, and leaves the others to those who drive on)
    if (c.thruN > 0 && g.endNode(nx) === g.startNode(c.thru[0]) && g.edgeLen[nx >> 1] < LANE_KNOWN) {
      let m3 = 0;
      let far = 0;
      for (let k = 0; k < g.deLanes[de]; k++) {
        if (!((mask >> k) & 1)) continue;
        // how many moves further on this lane still leads the right way
        let e = nx;
        let l = g.laneInto(de, k, nx);
        let ok = 0;
        for (let i = 0, d = g.edgeLen[nx >> 1]; i < c.thruN && d < LANE_KNOWN; i++) {
          const n = c.thru[i];
          if (!((g.lanesToward(e, n) >> l) & 1)) break;
          ok++;
          l = g.laneInto(e, l, n);
          e = n;
          d += g.edgeLen[n >> 1];
        }
        if (ok > far) {
          far = ok;
          m3 = 0;
        }
        if (ok === far) m3 |= 1 << k;
      }
      if (far > 0) mask = m3;
    }
    c.lanes = mask;
    if ((mask >> cur.lane) & 1) c.wantLane = -1;
    else {
      // nearest lane of the mask
      let best = -1;
      for (let k = 0; k < g.deLanes[de]; k++) if ((mask >> k) & 1 && (best < 0 || Math.abs(k - cur.lane) < Math.abs(best - cur.lane))) best = k;
      c.wantLane = best;
    }
  }

  /** Re-choose a move the current lane allows (too late to change lanes). */
  _rechoose(c) {
    const g = this.g;
    const cur = c.cur;
    const node = g.endNode(cur.de);
    let best = -1;
    let bestQ = Infinity;
    for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
      const o = g.adj[p];
      if (o === (cur.de ^ 1) || !(g.deFlags[o] & DE.DRIVE) || !(g.deFlags[o] & DE.PUBLIC)) continue;
      if (!((g.lanesToward(cur.de, o) >> cur.lane) & 1)) continue;
      // the straightest, and one that leads on
      const q = Math.abs(g.turn(cur.de, o)) + (this._badLeft(cur.de, o) || this._tightTurn(c, c.fromDe, cur.de, o) || this._hairpin(cur.de, o) ? 5 : 0) + (g.deFlags[o] & DE.THROUGH ? 0 : 10);
      if (q < bestQ) {
        bestQ = q;
        best = o;
      }
    }
    if (best >= 0) {
      const other = best !== cur.next;
      if (other) {
        c.routeN = 0;
        cur.setNext(best);
        this._planThru(c, best);
      } else cur.setNext(best);
      this._planLane(c);
    }
    c.wantLane = -1; // no such lane: keep the move; the curve crosses the lanes
  }

  /**
   * The metres over which the car can move into the next lane without its nose catching the tail of the car ahead
   * in this one: `over` when there is the room, less from a crawl, 0 when it stands too close behind it.
   */
  _pullOut(c, over) {
    if (!this.occ.leader(c.cur.de, c.cur.lane, c.cur.s, c.id, _info)) return over;
    // how much of the way across is made up on the leader
    const k = _info.speed < 0.5 ? 1 : Math.max(0, 1 - _info.speed / Math.max(c.v, 1));
    if (_info.gap - 0.5 >= over * PULL_CLEAR * k) return over;
    const d = (_info.gap - 0.5) / (PULL_CLEAR * k);
    return d >= Math.max(6.4, c.v * 1.4) ? d : 0;
  }

  /** Is a lane change into `lane` safe now? `back`: from how far behind the nose somebody there counts, metres. */
  _laneFree(c, lane, back = c.L + Math.max(5, c.v * 1.2)) {
    const cur = c.cur;
    const from = cur.s - back;
    if (!this.occ.leader(cur.de, lane, from, c.id, _info)) return true;
    const rear = _info.gap + from;
    return rear > cur.s + Math.max(LANE_FREE_AHEAD, c.v * 0.8);
  }

  /**
   * Is lane `lane` free to pull out into from a crawl: nobody beside, and nobody coming up in it who would have to
   * brake hard? (`_laneFree` is for a car that moves with the traffic.) `held`: behind one that stands there for good.
   */
  _laneClear(c, lane, held = false) {
    const occ = this.occ;
    const cur = c.cur;
    const tail = cur.s - c.L;
    let s = tail - 48;
    for (let k = 0; k < 8; k++) {
      if (!occ.leader(cur.de, lane, s, c.id, _info)) return true;
      const front = _info.s;
      const rear = _info.gap + s;
      if (rear > cur.s + Math.max(LANE_FREE_AHEAD, c.v * 0.8)) return true;
      if (front > tail - 2) return false;
      const dv = Math.max(0, _info.speed - c.v);
      // (who has waited long is let in: the one behind brakes a little harder)
      const late = held && c.stall > LET_IN;
      if (tail - front < 2 + _info.speed * (late ? 0.4 : 0.6) + (dv * dv) / (2 * (late ? 3.4 : 1.8))) return false;
      s = front + 0.05;
    }
    return false;
  }

  /**
   * Somebody ahead in this lane stands for a while or crawls (`occupancy.halt`), or waits to get past somebody who
   * does: pull out into the next lane when it is free. @param {import('../nav/occupancy.js').LeaderInfo} lead the
   * leader in the lane @param {Car|null|undefined} lo the same as a car of mine
   * @returns {number} extra room to keep to it meanwhile, metres
   */
  _pass(c, lead, lo) {
    const occ = this.occ;
    const cur = c.cur;
    const g = this.g;
    c.obst = false;
    if (cur.onConn || lead.gap > PASS_LOOK) return 0;
    const id = lead.id;
    const h = occ.halt[id];
    if (h === 0 && !(lo && lo.obst)) return 0;
    if (occ.de[id] !== cur.de) return 0;
    const n = g.carLanes(cur.de);
    if (n < 2) return 0;
    c.obst = true;
    const room = h > 0 ? PASS_ROOM : 0;
    // (a sweeper keeps to its lane, but not behind somebody parked for good)
    // who had come over into this lane when the one ahead stopped there stands half across, and with it both lanes:
    // back to where it came from
    const caught = cur.shift !== 0 && h > 0 && c.v < 0.3;
    if ((c.keepLane && !this._parked(id)) || c.haltDe >= 0 || (cur.shift !== 0 && !caught) || c.laneT > 0 || lead.gap < PASS_MIN) return room;
    for (let k = 0; k < 2; k++) {
      const tl = k === 0 ? cur.lane - 1 : cur.lane + 1;
      if (tl < 0 || tl >= n || (caught && tl !== cur.fromLane)) continue;
      // the lane the way on needs must be reached again beyond it
      if (cur.next >= 0 && !((g.lanesToward(cur.de, cur.next) >> tl) & 1) && g.stopS(cur.de) - occ.s[id] < PASS_BACK + c.L) continue;
      // no use where that lane stands too
      if (occ.leader(cur.de, tl, cur.s, c.id, _info) && _info.gap < lead.gap + 7 && (_info.speed < 1.2 || occ.halt[_info.id])) continue;
      if (caught ? !this._laneFree(c, tl, c.L + 0.4) : !this._laneClear(c, tl, h === 2)) continue;
      cur.changeLane(tl, Math.max(6.4, Math.min(lead.gap / PASS_CLEAR, 7 + c.v * 2.2)));
      c.passId = id;
      c.laneT = 1.2;
      c.obst = false;
      this.stats.passes++;
      return 0;
    }
    return room;
  }

  /** Is mover `id` parked for good (a wedding's cars at the kerb), not a car of mine that halts for a while? */
  _parked(id) {
    return this.occ.halt[id] === 2 && !this._byId[id];
  }

  /**
   * Does somebody who is parked for good stand ahead in lane `lane`, with room to come over beyond it? Who moved over
   * behind it stood half across, and with it both lanes.
   */
  _parkedIn(c, lane) {
    const occ = this.occ;
    const cur = c.cur;
    if (!occ.leader(cur.de, lane, cur.s, c.id, _info) || _info.gap > PASS_LOOK) return false;
    const id = _info.id;
    if (!this._parked(id) || occ.de[id] !== cur.de) return false;
    return this.g.stopS(cur.de) - occ.s[id] > PASS_BACK + c.L;
  }

  /**
   * Behind a queue or a slow car, with room in the next lane that leads the same way: over into that lane (without
   * it the lanes a street widens by before the lights stood empty beside a queue in the other).
   * @param {import('../nav/occupancy.js').LeaderInfo} lead the leader in the lane
   */
  _shorter(c, lead) {
    const cur = c.cur;
    if (cur.onConn || cur.shift !== 0 || c.laneT > 0 || c.wantLane >= 0 || c.keepLane || c.passId >= 0 || c.haltDe >= 0 || c.urgent || c.leaving) return;
    if (lead.gap < PASS_MIN || lead.gap > PASS_LOOK || cur.next < 0) return;
    const g = this.g;
    const de = cur.de;
    const n = g.carLanes(de);
    if (n < 2 || lead.speed > 0.7 * g.edgeSpeed[de >> 1]) return;
    const toEnd = cur.toEnd();
    if (toEnd < 12) return;
    const more = lead.speed < 2 ? SHORTER_STOP : SHORTER_GO;
    let best = -1;
    let bestGap = lead.gap + more;
    for (let k = 0; k < 2; k++) {
      const tl = cur.lane + (k === 0 ? 1 : -1);
      if (tl < 0 || tl >= n || !((c.lanes >> tl) & 1) || this._parkedIn(c, tl)) continue;
      let gap = toEnd + LANE_KNOWN;
      if (this.occ.leader(de, tl, cur.s, c.id, _info)) gap = _info.gap + (_info.speed - lead.speed) * 3;
      if (gap > bestGap) {
        bestGap = gap;
        best = tl;
      }
    }
    c.shortT = 0.5;
    if (best < 0) return;
    const fits = this._pullOut(c, Math.min(26, Math.max(8, Math.min(toEnd - 3, 6 + c.v * 1.8))));
    if (fits <= 0 || !this._laneClear(c, best)) return;
    cur.changeLane(best, fits);
    c.shortT = 5;
    this.stats.shorter++;
  }

  /**
   * Distance to where the car must stop for the junction ahead (Infinity when it may go). Sets `c.why` (a
   * `WHY` code) and `c.blockedBy` (the mover it waits for, -1 none).
   */
  _stopDistance(c) {
    const g = this.g;
    const cur = c.cur;
    const sig = this.signals;
    const occ = this.occ;
    const v = c.v;
    if (cur.onConn) {
      if (c.redRun === cur.de && this._urgentId === c.id) this._urgentAt = this.time;
      // inside the junction, turning into a street: people on its crossing (stop short of them while there is
      // the distance to)
      const to = cur.next;
      if (to >= 0 && (occ.pedsCrossing(to ^ 1) > 0 || (occ.footNode(g.startNode(to)) && occ.pedsAt(g.startNode(to)) > 0))) {
        const left = cur.conn.length - cur.d - CROSS_SHORT;
        if (left > (v * v) / (2 * this._pedB(c))) {
          c.why = WHY.PEDS;
          c.blockedBy = -1;
          return left;
        }
      }
      if (to < 0) return Infinity;
      const wait = this._waitBefore(c, to, cur.conn.length - cur.d);
      return wait < Infinity ? wait : this._peopleAhead(c, to, cur.conn.length - cur.d);
    }
    const de = cur.de;
    // the stop line, moved back where a waiting nose would stand in the curve of another approach
    let dStop = cur.toStop() - this._setback(de);
    // a piece so short that its line lies behind the start of its lanes: who comes onto it is no further than
    // before the junction, and looks once more from its end (else nobody on it would give way to anybody)
    if (dStop < 0 && c.commitDe !== de && !(sig && sig.controls(de)) && g.stopS(de) - this._setback(de) < g.laneStart(de) + 0.5) {
      const end = cur.toEnd() - 0.2;
      if (end > dStop && end > (v * v) / (2 * B_PEDS)) dStop = end;
    }
    if (dStop > Math.max(45, (v * v) / (2 * B_COMF) + 25)) return Infinity;
    const nx = cur.next;
    if (nx < 0) {
      c.why = WHY.HELD;
      return Math.max(0, cur.toEnd());
    }
    if (dStop < -0.5 && c.commitDe !== de) this._commit(c, de, nx);
    // caught before the line of a short piece when its light changed (the queue ahead did not move on): it
    // stays there for the next green
    else if (c.commitDe === de && dStop > -0.5 && c.stall > CAUGHT_S && this._red(de)) c.commitDe = -1;
    // committed (past the point where it could stop for the light): only the room beyond and people still count
    const committed = c.commitDe === de;
    const node = g.endNode(de);
    let why = 0;
    let by = -1;
    let redGo = false;
    // what is only seen further in no longer stops who would have to stand on the brake for it: he drives into the
    // junction, and gives way there
    const late = v > 2 && (committed ? cur.toEnd() - 0.2 : dStop) < (v * v) / (2 * (c.was === WHY.PEDS || c.was === WHY.JUNCTION ? B_LATE : B_CALM));
    const st = sig ? sig.vehicle(de) : LIGHT.NONE;
    // on a call and over its red light: those who have green hold until it is out of the junction
    if (c.redRun === de && this._urgentId === c.id) this._urgentAt = this.time;
    // people on the crossings of this junction, and people about to step out: a car never drives through them
    // (one that has passed its line still stops while it has the distance to)
    if (this._people(c, de, nx, st, committed)) {
      const room = committed ? cur.toEnd() - 0.2 : this._wn < 0 || v < 1.5 ? Infinity : dStop;
      if (room > (v * v) / (2 * this._pedB(c))) why = WHY.PEDS;
    }
    if (!why && !committed) {
      if (st === LIGHT.RED || st === LIGHT.RED_AMBER) {
        why = WHY.LIGHT;
        // on a call: down to a crawl at the line, then over the red light once the junction is clear (the
        // room beyond and people on the crossings still count, as for anybody past the line). Only where the
        // node is the whole junction: in one drawn as several nodes the streams of the other nodes cross its
        // way further in, and there it waits for its green like everybody
        if (c.urgent && this.urgentRed && dStop < URGENT_LINE && v < URGENT_CREEP && this._plainNode(node)) {
          // seen by those who have green: they hold at their lines
          this._urgentId = c.id;
          this._urgentDe = de;
          this._urgentOut = nx;
          this._urgentAt = this.time;
          if (this._urgentClear(c, de, nx)) {
            redGo = true;
            why = 0;
          }
        }
      } else if (st === LIGHT.AMBER && (v * v) / (2 * B_COMF * 1.4) < dStop) why = WHY.LIGHT;
      // a stop sign: stand once
      if (!why && g.deFlags[de] & DE.STOP && c.stoppedAt !== de) why = WHY.SIGN;
      if (!why && g.degree(node) >= 3) {
        const eta = Math.max(0, cur.toEnd()) / Math.max(v, 2);
        const b = this._junctionBlocked(c, de, nx, eta);
        if (b >= 0) {
          why = WHY.JUNCTION;
          by = b;
        }
      }
    }
    // room beyond the junction for the whole body: never stand inside a junction box (the queue on the next
    // edge, and on a short edge between two close junctions the light at its end). Only where the box is in
    // anyone's way: a node where streams cross or a zebra, or the start of a slip road too short to stand on (its
    // tail would stand in the lane it left); at a bend, a merge or another fork the queue just closes up.
    // A junction drawn as several nodes is one box: the room that counts is the room on the way out of it, less
    // the cars already inside on the same way; who is inside drives on (else every short link inside holds one
    // car and a three-lane approach lets nine cars through a green)
    const patience = this.patience * (0.8 + 0.4 * c.seed);
    if (why === WHY.JUNCTION && this.patienceJunction && c.stall > patience * 1.5) why = 0;
    const inside = !!sig && sig.inner(de);
    if (!why && this.roomRule && !inside && (this._boxWay(c, node, nx) || this._bentPiece(de, nx, c.L))) {
      // an impatient driver (standing longer than their patience) squeezes in with half the body beyond the
      // junction and no longer looks two junctions ahead
      const impatient = this.patienceRoom && c.stall > patience;
      // along the way through: the edges too short to wait on and the inner links, to the first edge to stand on
      let e = nx;
      let lane = cur.nextLane;
      let ahead = 0;
      let dist = Math.max(0, dStop);
      let k = 0;
      let waits = false;
      const wide = g.deLanes[de];
      while (k < c.thruN && ((sig && sig.inner(e) && !this._stores(e, c.L)) || (k === 0 && this._short(e, c.L)))) {
        const n2 = c.thru[k];
        // the cars inside ahead of this one take their room beyond first
        const mine = ahead;
        const all = g.deLanes[e] < wide;
        for (let ent = occ._head[e]; ent >= 0; ent = occ._next[ent]) {
          if (ent & 1) continue;
          const m = ent >> 1;
          if (m === c.id) continue;
          const l = occ.lane[m];
          if (all || l < 0 || l === lane || occ.lane2[m] === lane) ahead += occ.len[m] + 2.5;
        }
        dist += g.laneEnd(e) - g.laneStart(e) + 6;
        if (!impatient) {
          // the junction at its end must be free too, and nobody on its crossings
          const eta2 = dist / Math.max(v, 3);
          const b = late ? -1 : this._junctionBlocked(c, e, n2, eta2);
          if (b >= 0) {
            // ... unless this link holds the car between the two carriageways it crosses: who turns left
            // across the oncoming traffic drives in and waits there, and gets away when the lights change
            if (k === 0 && ahead === mine && g.stopS(e) - g.laneStart(e) >= c.L + WAIT_IN) {
              c.waitIn = e;
              waits = true;
              break;
            }
            why = WHY.JUNCTION;
            by = b;
            break;
          }
          if (!late && occ.pedsCrossing(e, n2) > 0) {
            why = WHY.PEDS;
            break;
          }
        }
        // the light at the end of a piece too short to stand on counts here already (nobody loses patience with it)
        if (sig && sig.controls(e)) {
          const st2 = sig.vehicle(e);
          if (st2 === LIGHT.RED || st2 === LIGHT.RED_AMBER || (st2 === LIGHT.AMBER && (v * v) / (2 * B_COMF * 1.4) < dStop)) {
            why = WHY.LIGHT;
            break;
          }
        }
        lane = g.laneInto(e, lane, n2);
        e = n2;
        k++;
      }
      if (!why && !waits) {
        const ls = g.laneStart(e);
        // the room beyond ends at the first car there that stands or crawls (where it will stand at the
        // latest if it brakes now), or at the red light of a short way out; the cars driving between here and
        // there close up behind it. While everything beyond flows, the car follows its leader through the
        // junction as drivers do (waiting for a car's length of empty road beyond would halve what a green
        // lets through)
        let limit = Infinity;
        const S = occ.s;
        const LEN = occ.len;
        const SP = occ.speed;
        for (let ent = occ._head[e]; ent >= 0; ent = occ._next[ent]) {
          const m = ent >> 1;
          if (m === c.id) continue;
          let so = S[m];
          if (ent & 1) {
            so += occ.tailOff[m];
            const l = occ.tailLane[m];
            if (l >= 0 && l !== lane) continue;
          } else {
            const l = occ.lane[m];
            if (l >= 0 && l !== lane && occ.lane2[m] !== lane) continue;
          }
          const vl = SP[m];
          if (vl >= FLOW_V) continue;
          const at = so - LEN[m] - 1 + (vl * vl) / 6;
          if (at < limit && !this._waitsForMe(m, c)) {
            limit = at;
            by = m;
          }
        }
        if (sig && g.stopS(e) - ls < c.L + 12 && sig.controls(e)) {
          const st2 = sig.vehicle(e);
          const need = (dist + g.stopS(e) - ls + c.L + 6) / Math.max(v, 4);
          if (!(st2 === LIGHT.GREEN && sig.greenLeft(e) > need) && g.stopS(e) < limit) {
            limit = g.stopS(e);
            by = -1;
          }
        }
        if (limit < Infinity) {
          for (let ent = occ._head[e]; ent >= 0; ent = occ._next[ent]) {
            const m = ent >> 1;
            if (m === c.id || SP[m] < FLOW_V) continue;
            let so = S[m];
            if (ent & 1) {
              so += occ.tailOff[m];
              const l = occ.tailLane[m];
              if (l >= 0 && l !== lane) continue;
            } else {
              const l = occ.lane[m];
              if (l >= 0 && l !== lane && occ.lane2[m] !== lane) continue;
            }
            if (so - LEN[m] < limit) ahead += LEN[m] + 2.5;
          }
        }
        if (limit - ls - ahead < (impatient ? c.L * 0.5 : c.L + 0.3)) why = WHY.ROOM;
        else by = -1;
      }
    }
    // the queue beyond came to a stand too late for this one to stop before the junction with the brakes a driver
    // has: it goes on, up to the last car of that queue (who follows close behind it could not stop either)
    if (why === WHY.ROOM && v > 2 && (v * v) / (2 * B_LATE) > (committed ? cur.toEnd() - 0.2 : dStop)) {
      why = 0;
      by = -1;
    }
    // somebody came into sight when this one could no longer stop: it drives on, when the other is far enough off
    if (why === WHY.JUNCTION && v > 1.5 && (v * v) / (2 * B_LATE) > (committed ? cur.toEnd() - 0.2 : dStop) && this._farOff(by, c)) {
      why = 0;
      by = -1;
      if (!committed) this._commit(c, de, nx);
    }
    // it moves off from its line: not into the side of one that stands across the way it is going to drive
    if (!why && !committed && v < 3 && dStop < 2.5 && c.wait < BODY_WAIT) {
      const o = this._standsAcross(c);
      if (o) {
        why = WHY.JUNCTION;
        by = o.id;
      }
    }
    if (!why && !committed) {
      const o = this._mergeYield(c);
      if (o) {
        why = WHY.MERGE;
        by = o.id;
      }
    }
    if (why) {
      c.why = why;
      c.blockedBy = by;
      // a committed car still stops before the junction box (on the zebra at worst)
      return Math.max(0, committed ? cur.toEnd() - 0.2 : dStop);
    }
    if (redGo) {
      // nothing else holds it (room beyond, people): it goes, and that is settled
      this._commit(c, de, nx);
      c.redRun = de;
      this.stats.redRuns++;
    }
    if (!committed && dStop < Math.max(1.5, v * 0.25)) this._commit(c, de, nx);
    return this._peopleAhead(c, nx, cur.toEnd() + g.edgeLen[de >> 1] - g.laneEnd(de) + g.laneStart(nx));
  }

  /**
   * On the curve to a piece inside a junction that is too short to stand on, `d` metres from its nose to the start of
   * the lanes of `e`: who has to give way at the end of that piece does it here, where his nose is still clear of the
   * stream he waits for. Once on the piece he drives on over it: a driver who turned left at the crossing of two
   * avenues crept on to the end of it, stood with his nose in the lane he had to cross, and the two waited for each
   * other. Returns the distance to where he waits (Infinity: nobody comes, or he can no longer stop there).
   */
  _waitBefore(c, e, d) {
    const g = this.g;
    if (!this._short(e, c.L) || (this.signals && this.signals.controls(e)) || g.degree(g.endNode(e)) < 3) return Infinity;
    const n = c.thruN > 0 ? c.thru[0] : this._straight(e);
    if (n < 0 || g.startNode(n) !== g.endNode(e)) return Infinity;
    const at = d + g.stopS(e) - this._setback(e) - g.laneStart(e);
    if (at < -0.5 || at < (c.v * c.v) / (2 * B_LATE)) return Infinity;
    const by = this._junctionBlocked(c, e, n, (d + g.edgeLen[e >> 1] * 0.5) / Math.max(c.v, 2));
    if (by < 0) return Infinity;
    c.why = WHY.JUNCTION;
    c.blockedBy = by;
    return Math.max(0, at);
  }

  /**
   * People on a crossing and red lights further along the way than the junction in front: on a street cut into
   * pieces of a dozen metres by its yard entries, and across a square with two stop lines twenty metres apart, a
   * driver sees the people three nodes on and brakes in time, not only when the last piece begins. The same for the
   * light at the end of such a piece: a quarter of all lights in the city stand at the end of one too short to
   * stand on, and a driver who looked only at the piece he is on would be over the line before he saw it. The
   * nose stops at the line of that light and the tail stays over the node behind, unless people or streams cross
   * there or the piece bends off from another way on (the tail of a car on a slip road would stand in the lane it
   * left): then the car stops before that node. `e` is the edge the car drives onto next, `d` the distance from
   * its nose to where the lanes of `e` start; the way beyond
   * `e` is taken to be straight on. Returns the distance to the line it stops at (Infinity: nobody).
   */
  _peopleAhead(c, e, d) {
    const g = this.g;
    const occ = this.occ;
    const sig = this.signals;
    const reach = (c.v * c.v) / (2 * B_COMF) + 12;
    let back = -1;
    let from = -1;
    for (let k = 0; k < 4 && d < reach; k++) {
      const node = g.endNode(e);
      const on = g.edgeLen[e >> 1];
      const line = d + g.stopS(e) - g.laneStart(e) - (sig && sig.controls(e) ? this._setback(e) : 0);
      if (sig && sig.controls(e) && !this._clearsLight(c, e)) {
        const st = sig.vehicle(e);
        if (st === LIGHT.RED || st === LIGHT.RED_AMBER || (st === LIGHT.AMBER && (c.v * c.v) / (2 * B_COMF * 1.4) < line)) {
          c.why = WHY.LIGHT;
          c.blockedBy = -1;
          return Math.max(0, back >= 0 && ((this._short(e, c.L) && occ.boxNode(g.startNode(e))) || this._bentPiece(from, e, c.L)) ? back : line);
        }
      }
      back = line;
      from = e;
      const s = occ.straight(e);
      if (occ.pedsCrossing(e) > 0 || (s >= 0 && occ.pedsCrossing(s ^ 1) > 0) || (occ.footNode(node) && occ.pedsAt(node) > 0)) {
        const at = d + g.stopS(e) - g.laneStart(e);
        if (this._wn < 0 || at > (c.v * c.v) / (2 * this._pedB(c))) {
          c.why = WHY.PEDS;
          c.blockedBy = -1;
          return Math.max(0, at);
        }
      }
      if (s < 0) break;
      d += on - g.laneStart(e) + g.laneStart(s);
      e = s;
    }
    return Infinity;
  }

  /**
   * How hard to slow down now for what lies beyond the next edge: the back of a queue on the pieces after it and
   * the turns the car has planned there. The register answers for the car's own edge and the one after it, and a
   * street is cut into pieces of a few metres by its crossings and yard entries: looking no further, a driver at
   * 50 km/h saw a standing queue one piece away and stood on the brake at 9 m/s². This only slows a car that is
   * moving; who is close to something is stopped by the nearer checks of `_drive`. `queue`: look for queues
   * (false when somebody is ahead already on the nearer edges). Returns what the queue asks for, an addition to the
   * free acceleration (Infinity: nothing there), and sets `_farTurn`, the deceleration the turns ask for.
   */
  _farAhead(c, v, queue) {
    const g = this.g;
    const occ = this.occ;
    const cur = c.cur;
    let e = cur.next;
    // from the nose to the end of the lanes of `e`
    let d = (cur.onConn ? cur.conn.length - cur.d : cur.toEnd() + g.edgeLen[cur.de >> 1] - g.laneEnd(cur.de) + g.laneStart(e)) + g.laneEnd(e) - g.laneStart(e);
    const reach = (v * v) / (2 * B_COMF) + v * c.T + 6;
    let lane = cur.nextLane;
    let a = Infinity;
    this._farId = -1;
    this._farTurn = Infinity;
    let short = true;
    for (let k = 0; k < 6 && d < reach; k++) {
      const known = k < c.thruN;
      const n = known ? c.thru[k] : occ.straight(e);
      if (n < 0 || g.startNode(n) !== g.endNode(e)) break;
      const t = Math.abs(g.turn(e, n));
      if (!known && t > 0.6) break;
      if (t >= 0.2) {
        const vt = this._turnSpeed(e, n, t);
        if (v > vt) this._farTurn = Math.min(this._farTurn, -(v * v - vt * vt) / (2 * Math.max(1, d)));
      }
      const link = g.edgeLen[e >> 1] - g.laneEnd(e) + g.laneStart(n);
      // the end of a short piece where it has to give way, or to stop: looked at before the piece begins (on it
      // there is no room left to brake)
      // (the pieces behind it as well, as long as all are short: the four nodes of a crossing of two avenues)
      if (short && (short = g.laneEnd(e) - g.laneStart(e) < SHORT_WAY && !(this.signals && this.signals.controls(e)))) {
        const stop = (g.deFlags[e] & DE.STOP) !== 0 && c.stoppedAt !== e;
        if (stop || (g.degree(g.endNode(e)) >= 3 && this._junctionBlocked(c, e, n, Math.max(0, d) / Math.max(v, 2)) >= 0)) {
          const q = this._idmStop(c, v, Math.max(0.5, d - g.laneEnd(e) + g.stopS(e) - (this._short(e, c.L) ? this._setback(e) : 0)));
          if (q < a) {
            a = q;
            this._farId = -1;
          }
        }
      }
      const lanes = g.deLanes[n];
      if (lane >= lanes) lane = lanes - 1;
      if (queue && occ.leader(n, lane, g.laneStart(n) - link - 0.01, c.id, _info)) {
        // no room behind it for the whole car: it will stop before that piece, not at the bumper
        const room = _info.speed < FLOW_V && _info.gap - link < c.L + 1;
        const gap = room ? Math.min(d, d + _info.gap - 0.5) : d + _info.gap - 0.5;
        if (gap > S0 && _info.speed < v) {
          const q = room ? this._idmStop(c, v, gap) : this._idm(c, v, gap, _info.speed);
          if (q < a) {
            a = q;
            this._farId = _info.id;
          }
        }
        break;
      }
      d += link + g.laneEnd(n) - g.laneStart(n);
      e = n;
    }
    return a;
  }

  /**
   * The braking a driver accepts for people on a crossing: calm while he only learns of them, all he has once he brakes
   * for them already (else he would let go of the brake half-way), and when nobody can tell him where they are.
   */
  _pedB(c) {
    return this._wn < 0 || c.was === WHY.PEDS ? B_PEDS : B_CALM;
  }

  /**
   * Must a car that arrives on `de` and leaves by `nx` stop for people: somebody on one of the two crossings it
   * drives over at this node (the one of its own street, the one of the street it leaves by), or somebody waiting
   * at their kerb who is about to step out: with the green man at once, at a zebra without lights when the
   * driver is one of the 85 % who stop (life.md §3.4; not one who has passed the line already).
   */
  _people(c, de, nx, st, committed) {
    const occ = this.occ;
    if (occ.pedsCrossing(de, nx) > 0) return true;
    // where a footway runs through the node, people cross over the node itself whichever leg they are
    // counted on: in the way of a car that turns there too
    const node = this.g.endNode(de);
    if (occ.footNode(node) && occ.pedsAt(node) > 0) return true;
    // people at the kerb hold a car that has yet to reach its line; one already over it clears the crossing
    // for them instead of standing on it (they do not step out in front of it: the crowd's last look)
    if (committed || occ.pedsWaiting(de, nx) <= 0) return false;
    const sig = this.signals;
    const zebra = st === LIGHT.NONE && c.zebraYield && (this.g.nodeFlags[this.g.endNode(de)] & NODE.CROSSING) !== 0;
    for (let k = 0; k < 2; k++) {
      const key = k === 0 ? de : nx ^ 1;
      if (occ.pedsWaiting(key) <= 0) continue;
      const w = sig ? sig.pedestrian(key) : WALK.NONE;
      if (w === WALK.GO || (w === WALK.NONE && zebra)) return true;
    }
    return false;
  }

  /**
   * Is standing in this node in someone's way (`occ.boxNode`), or anywhere on the whole way of `c` through a
   * junction drawn as several nodes: the first of them (`node`, which leads into `nx`) is often no more than the
   * place where a crossing or a tram track meets the approach (площадь Восстания, on all its sides), and the
   * streams cross further in.
   */
  _boxWay(c, node, nx) {
    if (this.occ.boxNode(node)) return true;
    const g = this.g;
    const sig = this.signals;
    let e = nx;
    for (let k = 0; k < c.thruN && sig && sig.inner(e); k++) {
      if (this.occ.boxNode(g.endNode(e))) return true;
      e = c.thru[k];
    }
    return false;
  }

  /** Does `de` bend off from another way on at the end of `from`, too short for a car of length `L` to stand on? */
  _bentPiece(from, de, L) {
    const g = this.g;
    if (!this._short(de, L) || Math.abs(g.turn(from, de)) <= 0.25) return false;
    const node = g.endNode(from);
    for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
      const o = g.adj[p];
      if (o !== de && o !== (from ^ 1) && g.deFlags[o] & DE.DRIVE) return true;
    }
    return false;
  }

  /** Is mover `id` a car of mine that stands still because the body of `c` is in its way? */
  _waitsForMe(id, c) {
    const o = this._byId[id];
    return !!o && o.id === id && o.why === WHY.GEO && o.blockedBy === c.id;
  }

  /** Does mover `id` stand in a queue whose first car waits for the body of `c` to be out of its way? */
  _stuckBehind(id, c) {
    if (!this._byId[id]) {
      // (a bus or a tram that stands before a car: before this one, or before one that queues behind it)
      const all = this.transit && this.transit.vehicles;
      for (let i = 0; all && i < all.length; i++) {
        const v = all[i];
        // (a tram has two numbers: this one is that of the lanes it runs along)
        if ((v.sid >= 0 ? v.sid : v.id) !== id) continue;
        if (v.v > 0.3) return false;
        for (let k = 0, n = v.carBy; k < 6 && n >= 0; k++) {
          if (n === c.id) return true;
          const o = this._byId[n];
          if (!o || o.v > 0.3 || (o.why !== WHY.GEO && o.why !== WHY.LEADER)) return false;
          n = o.blockedBy;
        }
      }
      return false;
    }
    for (let k = 0, n = id; k < 6 && n >= 0; k++) {
      const o = this._byId[n];
      if (!o || o.id !== n || o.v > 0.3 || (o.why !== WHY.GEO && o.why !== WHY.LEADER)) return false;
      if (o.blockedBy === c.id) return o.why === WHY.GEO;
      n = o.blockedBy;
    }
    return false;
  }

  /**
   * Past the line of `de` for good. When a piece too short to stand on follows, the light at its end is settled
   * here too: not red now, so the car clears it even when it changes while the car is on the piece.
   */
  _commit(c, de, nx) {
    c.commitDe = de;
    c.lightOff = nx >= 0 && this.signals && this.signals.controls(nx) && this._short(nx, c.L) && !this._red(nx) ? nx : -1;
  }

  /** Does `c` clear the light of the short piece `de` whatever it shows now (see `_commit`)? Not once it stands. */
  _clearsLight(c, de) {
    return c.lightOff === de && c.stall <= CAUGHT_S;
  }

  /** Has `de` a light at its end that is red (or red and amber)? */
  _red(de) {
    const sig = this.signals;
    if (!sig || !sig.controls(de)) return false;
    const st = sig.vehicle(de);
    return st === LIGHT.RED || st === LIGHT.RED_AMBER;
  }

  /** True when a car of length `L` cannot stand on `de` without reaching back into the junction behind. */
  _short(de, L) {
    const g = this.g;
    return g.stopS(de) - this._setback(de) - g.laneStart(de) < L + 0.3;
  }

  /**
   * Is the inner link `de` of a wide junction long enough for a car or more (of length `L`) to stand on it, out of everybody's way? Then
   * the room is asked for there, not beyond the next light as well: one car a green left Большой проспект В.О. for
   * Кадетская, whose carriageway begins with thirty empty metres inside the junction.
   */
  _stores(de, L) {
    const g = this.g;
    return g.stopS(de) - this._setback(de) - g.laneStart(de) >= Math.max(STORE, L + 2);
  }

  /**
   * Metres to stop short of `graph.stopS(de)` so that the nose of a waiting car stays out of the curves other
   * approaches drive through the junction (where the graph's junction setback is small, at sharp merges).
   * Computed once per directed edge, at most 6 m (`DEEP_BACK` inside a junction).
   */
  _setback(de) {
    let v = this._setbacks[de];
    if (v >= 0) return v;
    const g = this.g;
    const node = g.endNode(de);
    const conn = this._conn;
    const P = this._pts;
    let n = 0;
    let n1 = 0;
    // (inside a wide junction the pieces are short and lie across one another: the lanes of the other way go on past the
    // node, over the place where this one ends. Who turned left at площадь Восстания waited for the oncoming cars with
    // his nose in their lane, and the two stood before each other for a minute)
    const deep = !!this.signals && this.signals.inner(de) && !this.signals.controls(de);
    for (let pass = 0; pass < (deep ? 2 : 1); pass++) {
      n1 = n;
      for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
        const inc = g.adj[p] ^ 1;
        if (inc === de || !(g.deFlags[inc] & DE.DRIVE) || !g.deLanes[inc]) continue;
        for (let li = 0; li < g.deLanes[inc]; li++) {
          for (let q = g.nodeAdj0[node]; q < g.nodeAdj0[node + 1]; q++) {
            const o = g.adj[q];
            if (o === (inc ^ 1) || !(g.deFlags[o] & DE.DRIVE) || !g.deLanes[o]) continue;
            const lo = g.laneInto(inc, li, o);
            if (pass === 0) {
              g.connectLanes(inc, li, o, lo, conn);
              n = putCurve(P, n, conn.p);
              continue;
            }
            // the way on from there
            if (o === (de ^ 1)) continue;
            const s0 = g.laneStart(o);
            const s1 = Math.min(g.laneEnd(o), s0 + DEEP_WAY);
            for (let s = s0 + 1; s < s1 && n < P.length - 2; s += 1) {
              g.sample(o, s, g.laneOffset(o, lo), _S, 0);
              P[n++] = _S.x;
              P[n++] = _S.z;
            }
            const on = s1 - s0 < DEEP_WAY ? this._straight(o) : -1;
            if (on < 0) continue;
            g.connectLanes(o, lo, on, g.laneInto(o, lo, on), conn);
            n = putCurve(P, n, conn.p);
          }
        }
      }
    }
    if (!deep) n1 = n;
    v = 0;
    const stop = g.stopS(de);
    for (let l = 0; l < g.deLanes[de]; l++) {
      let k = 0;
      for (; k <= (deep ? 2 * DEEP_BACK : 12); k++) {
        g.sample(de, stop - k * 0.5, g.laneOffset(de, l), _S, 0);
        // the front 1.8 m of a waiting car (a box) against a passing car (a disc of 1.05 m round each point
        // of its curve; a van or a lorry on the way on)
        const cx = _S.x - _S.hx * 0.9;
        const cz = _S.z - _S.hz * 0.9;
        let hit = false;
        for (let i = 0; i < n && !hit; i += 2) {
          const dx = P[i] - cx;
          const dz = P[i + 1] - cz;
          const a = Math.max(0, Math.abs(dx * _S.hx + dz * _S.hz) - 0.9);
          const b = Math.max(0, Math.abs(-dx * _S.hz + dz * _S.hx) - 0.95);
          const r = i < n1 ? 1.05 : 1.35;
          if (a * a + b * b < r * r) hit = true;
        }
        if (!hit) break;
      }
      v = Math.max(v, Math.min(deep ? DEEP_BACK : 6, k * 0.5));
    }
    this._setbacks[de] = v;
    return v;
  }

  /**
   * `occupancy.junctionBlocked` with what this system knows about its own cars: one of them that stands at
   * (or brakes for) its line for another reason (a red light, no room beyond the junction, a queue) is not
   * coming, so nobody waits for it; two that wait only for each other are untangled by who waited longer.
   * Movers of other systems (buses, trams) follow the register's own rules.
   * @returns {number} the mover to wait for, -1 when the way is clear
   */
  _junctionBlocked(c, deIn, deOut, eta) {
    const g = this.g;
    const occ = this.occ;
    const node = g.endNode(deIn);
    const sig = this.signals;
    const lights = !!sig && sig.controller(deIn) >= 0;
    const S = occ.s;
    const LEN = occ.len;
    const SP = occ.speed;
    const head = occ._head;
    const nextEnt = occ._next;
    const time = occ.time;
    const myWait = c.wait;
    const iClear = occ.clearing(c.id, deIn) || this._pastRed(c, deIn);
    // a slip road or a ramp that runs into the kerb lane: who drives by further in is no reason to wait
    const bend = g.turn(deIn, deOut);
    const slip = bend > 0.02 && bend <= 0.6 && g.deLanes[deOut] > 1 && c.cur.de === deIn && c.cur.next === deOut && c.cur.nextLane === g.deLanes[deOut] - 1;
    // an ambulance or a patrol car on a call waits at its red light here: whoever would cross its way lets it go
    if (this._urgentDe >= 0 && this.time - this._urgentAt < 0.6 && this._urgentDe !== deIn && this._urgentId !== c.id && g.endNode(this._urgentDe) === node) {
      if (g.conflicts(deIn, deOut, this._urgentDe, this._urgentOut)) return this._urgentId;
    }
    for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
      const o = g.adj[p];
      // inside the junction on a path that crosses mine
      const start = g.laneStart(o);
      for (let ent = head[o]; ent >= 0; ent = nextEnt[ent]) {
        if (ent & 1) continue;
        const m = ent >> 1;
        // (one that turned into my street and stands in the queue there, only its tail not quite in the lane yet, is
        // the end of that queue and no crossing traffic: the lanes beside it are free)
        if (m === c.id || S[m] - LEN[m] >= (o === deOut ? start - TAIL_IN : start)) continue;
        const from = occ.from[m];
        if (from < 0 || from === deIn || g.endNode(from) !== node) continue;
        if (!g.conflicts(deIn, deOut, from, o)) continue;
        if (slip && o === deOut && this._keepsIn(m, deOut)) continue;
        // (it has backed up to let this one by: past it, by where the bodies are)
        const mb = this._byId[m];
        if (mb && mb.id === m && holdsFor(mb, c.id)) continue;
        // (the queue it stands in cannot move until this one has gone: its nose is in the way of the first)
        if (this._stuckBehind(m, c)) continue;
        return m;
      }
      // approaching on another leg with the right of way
      const inc = o ^ 1;
      if (inc === deIn) continue;
      if (!iClear && sig && sig.inner(inc)) {
        const m = this._clearsVia(inc, deIn, deOut);
        if (m >= 0) return m;
      }
      // (the last piece of a street before the junction is often a dozen metres long: who comes along it at
      // 50 km/h is still two pieces back when this one looks)
      // (inside a junction only who is about to be there: across a square with green for both ways the oncoming
      // cars are always somewhere on the pieces before it, and he who turns left goes between them)
      if (!iClear && g.edgeLen[inc >> 1] < SEE_BACK && g.deLanes[inc] > 0 && !(sig && sig.controls(inc))) {
        const to = this._straight(inc);
        if (to >= 0 && g.conflicts(deIn, deOut, inc, to) && this._givesWay(deIn, deOut, inc, to, lights)) {
          const m = this._comesOver(inc, g.laneEnd(inc), eta + (sig && sig.inner(inc) ? SEE_IN : 4), deIn, c.id, 0, slip && to === deOut ? deOut : -1);
          if (m >= 0) return m;
        }
      }
      if (head[inc] < 0) continue;
      if (lights) {
        const st = sig.vehicle(inc);
        if (st === LIGHT.RED || st === LIGHT.RED_AMBER) continue;
      }
      const end = g.laneEnd(inc);
      for (let ent = head[inc]; ent >= 0; ent = nextEnt[ent]) {
        if (ent & 1) continue;
        const m = ent >> 1;
        if (m === c.id) continue;
        const dist = end - S[m];
        if (dist < -1) continue;
        const v = SP[m];
        if (dist / Math.max(v, 1.5) > eta + 4) continue;
        const mc = this._byId[m];
        // the lights changed while it was inside: it clears the junction before the next stream comes in
        const clears = occ.clearing(m, inc);
        if (clears && !iClear) {
          let to = occ.next[m];
          if (to < 0) to = this._straight(inc);
          if (to >= 0 && g.conflicts(deIn, deOut, inc, to)) return m;
          continue;
        }
        if (iClear && !clears && !(mc && mc.id === m ? mc.commitDe === inc && mc.v > 1 : v > 2)) continue;
        if (mc && mc.id === m) {
          const stops = mc.why >= WHY.LIGHT && mc.why !== WHY.GEO && mc.why !== WHY.PLAYER && (mc.v * mc.v) / 6 < mc.cur.toStop() + 0.5;
          if (mc.why === WHY.JUNCTION && mc.blockedBy === c.id) {
            if (myWait > mc.wait + 0.5 || (Math.abs(myWait - mc.wait) <= 0.5 && c.serial < mc.serial)) continue;
          } else if (stops || (mc.v < 0.3 && mc.why !== WHY.FREE)) continue;
        } else if (v < 0.3) {
          const wait = time - occ.still[m];
          if (dist > 4 && wait > 2) continue;
          if (wait > 3 && (myWait > wait || (myWait > 3 && c.id < m))) continue;
        }
        let to = occ.next[m];
        if (to < 0) to = this._straight(inc);
        if (to < 0 || !g.conflicts(deIn, deOut, inc, to)) continue;
        if (!this._givesWay(deIn, deOut, inc, to, lights)) continue;
        if (slip && to === deOut && this._keepsIn(m, deOut)) continue;
        return m;
      }
    }
    return -1;
  }

  /**
   * Is `c` over its stop line although its light has changed (it was too close to stop, or the piece between the
   * line and the junction is too short to stand on), and looks from there at the end of the link `deIn` further
   * in? It clears the junction like somebody on that link already (`occupancy.clearing`): who has green lets it
   * out. Without this the two wait for each other through the whole green (Литейный at улица Пестеля).
   */
  _pastRed(c, deIn) {
    const de = c.cur.de;
    if (de === deIn || c.commitDe !== de || c.cur.onConn) return false;
    const st = this.signals ? this.signals.vehicle(de) : LIGHT.NONE;
    return st !== LIGHT.GREEN && st !== LIGHT.NONE;
  }

  /** Is mover `m` a car that comes into `deOut` further in than its kerb lane, and stays there? */
  _keepsIn(m, deOut) {
    const o = this._byId[m];
    if (!o || o.id !== m || o.wantLane >= 0) return false;
    const cur = o.cur;
    const lane = cur.onConn ? cur.nextLane : cur.lane;
    const own = this.g.deLanes[cur.onConn && cur.next >= 0 ? cur.next : cur.de];
    return lane < own - 1 && lane < this.g.deLanes[deOut] - 1;
  }

  /**
   * A mover further back that drives on over `e` (its next edge) and is `dist` metres after the start of `e` within
   * `horizon` seconds: over the pieces of a street too short to look at one by one; -1 none. `slipTo`: only those
   * who come in its kerb lane.
   */
  _comesOver(e, dist, horizon, not, self, depth, slipTo = -1) {
    const g = this.g;
    const occ = this.occ;
    const sig = this.signals;
    const node = g.startNode(e);
    for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
      const de = g.adj[p] ^ 1;
      if (de === (e ^ 1) || de === not || !g.deLanes[de]) continue;
      if (sig && sig.controls(de)) {
        const st = sig.vehicle(de);
        if (st === LIGHT.RED || st === LIGHT.RED_AMBER) continue;
      }
      const len = g.edgeLen[de >> 1];
      const on = this._straight(de) === e;
      for (let ent = occ._head[de]; ent >= 0; ent = occ._next[ent]) {
        if (ent & 1) continue;
        const m = ent >> 1;
        if (m === self) continue;
        const v = occ.speed[m];
        // (who stands or crawls there lets it go)
        if (v < 3 || (occ.next[m] >= 0 ? occ.next[m] !== e : !on)) continue;
        if ((len - occ.s[m] + dist) / v > horizon) continue;
        const o = this._byId[m];
        if (o && o.id === m && o.why >= WHY.LIGHT && o.why !== WHY.GEO && o.why !== WHY.PLAYER && (o.v * o.v) / 6 < o.cur.toStop() + 0.5) continue;
        if (slipTo >= 0 && this._keepsIn(m, slipTo)) continue;
        return m;
      }
      if (on && depth < 2 && len + dist < SEE_BACK) {
        const m = this._comesOver(de, len + dist, horizon, not, self, depth + 1, slipTo);
        if (m >= 0) return m;
      }
    }
    return -1;
  }

  /**
   * Somebody one link further back who clears the junction (their light has changed) over the inner link `inc`
   * and then crosses the move `deIn -> deOut`; -1 none.
   */
  _clearsVia(inc, deIn, deOut) {
    const g = this.g;
    const occ = this.occ;
    const sig = this.signals;
    const node = g.startNode(inc);
    for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
      const de = g.adj[p] ^ 1;
      if (de === (inc ^ 1)) continue;
      for (let ent = occ._head[de]; ent >= 0; ent = occ._next[ent]) {
        if (ent & 1) continue;
        const m = ent >> 1;
        const o = this._byId[m];
        const mine = !!o && o.id === m;
        if ((mine ? o.cur.next : occ.next[m]) !== inc) continue;
        if (sig.inner(de)) {
          if (!occ.clearing(m, de)) continue;
        } else {
          // just over its stop line, or too close to it to stop
          if (!mine || o.commitDe !== de) continue;
          const st = sig.vehicle(de);
          if (st === LIGHT.GREEN || st === LIGHT.NONE) continue;
          // (one that stands there, short of where the streams cross, has missed its moment: they drive on)
          if (o.stall > CLEAR_WAIT) continue;
        }
        const to = mine && o.thruN > 0 && g.startNode(o.thru[0]) === g.endNode(inc) ? o.thru[0] : this._straight(inc);
        if (to >= 0 && g.conflicts(deIn, deOut, inc, to)) return m;
      }
    }
    return -1;
  }

  /**
   * Is (x, z) within `pad` metres of a vehicle that stands still now (mine, or a bus or a tram)? `out` as for the
   * parked cars (`traffic.parkedAt`), `y` the level it is asked for, `vMax` counts those that creep as well.
   */
  standingAt(x, z, pad = 0, out = null, y = NaN, vMax = STILL) {
    this._standing.update(this.time, this.cars, this.transit ? this.transit.vehicles : null);
    return this._standing.at(x, z, pad, out, y, vMax);
  }

  /**
   * Would somebody stepping off the kerb at (x0, z0) towards (x1, z1) walk into a car on the first
   * `STEP_REACH` metres: its body, or where a moving one is within `STEP_AHEAD` seconds? (`occupancy.bodyNear`)
   * `key`, `key2`: the crossing keys of the step (-1 none).
   */
  stepInto(x0, z0, x1, z1, key = -1, key2 = -1) {
    let dx = x1 - x0;
    let dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 1e-3) return false;
    const k = Math.min(len, STEP_REACH) / len;
    dx *= k;
    dz *= k;
    const cars = this.cars;
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      const ox = x0 - c.x;
      const oz = z0 - c.z;
      if (ox > 18 || ox < -18 || oz > 18 || oz < -18) continue;
      // one that stands at the line of this very crossing for its people is no obstacle to them: they pass in
      // front of it (else the two would wait for each other: the driver for the walker at the kerb, the walker
      // for the bonnet at the line). One that stands for people anywhere else (in a turn, on a link of the
      // junction that lies under the crossing) is in the way like any other, but not for ever
      if (c.why === WHY.PEDS && c.v < 0.3) {
        if (c.wait > STEP_PATIENCE) continue;
        const cur = c.cur;
        if (!cur.onConn) {
          const de = cur.de;
          const nb = cur.next >= 0 ? cur.next ^ 1 : -2;
          if (de === key || de === key2 || nb === key || nb === key2) continue;
        }
      }
      // the way in the frame of the body: along it and to its side
      const pa = ox * c.bx + oz * c.bz;
      const ps = oz * c.bx - ox * c.bz;
      const da = dx * c.bx + dz * c.bz;
      const ds = dz * c.bx - dx * c.bz;
      const a0 = -c.L / 2 - 0.3;
      const a1 = c.L / 2 + 0.3 + Math.min(STEP_SWEEP, c.v * STEP_AHEAD);
      // (a moving one keeps more room to its sides: its way bends, and nobody walks along its wing)
      const hw = c.W / 2 + (c.v > 1 ? STEP_SIDE : 0.35);
      // the part of the segment inside the box (Liang-Barsky)
      let t0 = 0;
      let t1 = 1;
      if (da > 1e-9 || da < -1e-9) {
        let ta = (a0 - pa) / da;
        let tb = (a1 - pa) / da;
        if (ta > tb) {
          const q = ta;
          ta = tb;
          tb = q;
        }
        if (ta > t0) t0 = ta;
        if (tb < t1) t1 = tb;
      } else if (pa < a0 || pa > a1) continue;
      if (t0 > t1) continue;
      if (ds > 1e-9 || ds < -1e-9) {
        let ta = (-hw - ps) / ds;
        let tb = (hw - ps) / ds;
        if (ta > tb) {
          const q = ta;
          ta = tb;
          tb = q;
        }
        if (ta > t0) t0 = ta;
        if (tb < t1) t1 = tb;
      } else if (ps < -hw || ps > hw) continue;
      if (t0 <= t1) return true;
    }
    return false;
  }

  /** A node that is a whole junction by itself: no link of a junction drawn as several nodes meets it. */
  _plainNode(node) {
    const g = this.g;
    const sig = this.signals;
    for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
      const o = g.adj[p];
      if (sig.inner(o) || sig.inner(o ^ 1)) return false;
    }
    return true;
  }

  /**
   * On a call at a red light: is nobody inside the junction on a path that crosses `deIn -> deOut`, and nobody
   * who has green within `URGENT_LOOK` seconds of it on such a path?
   */
  _urgentClear(c, deIn, deOut) {
    const g = this.g;
    const occ = this.occ;
    const node = g.endNode(deIn);
    const sig = this.signals;
    const S = occ.s;
    const head = occ._head;
    const nextEnt = occ._next;
    for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
      const o = g.adj[p];
      const start = g.laneStart(o);
      for (let ent = head[o]; ent >= 0; ent = nextEnt[ent]) {
        if (ent & 1) continue;
        const m = ent >> 1;
        if (m === c.id || S[m] - occ.len[m] >= start) continue;
        const from = occ.from[m];
        if (from < 0 || from === deIn || g.endNode(from) !== node) continue;
        if (g.conflicts(deIn, deOut, from, o)) return false;
      }
      const inc = o ^ 1;
      if (inc === deIn || head[inc] < 0) continue;
      if (sig && sig.vehicle(inc) === LIGHT.RED) continue;
      const end = g.laneEnd(inc);
      for (let ent = head[inc]; ent >= 0; ent = nextEnt[ent]) {
        if (ent & 1) continue;
        const m = ent >> 1;
        if (m === c.id) continue;
        const dist = end - S[m];
        if (dist < -1) continue;
        const v = occ.speed[m];
        // standing at its line for this car, or too far to be here before this car is through
        if (v < 0.3 || dist / Math.max(v, 3) > URGENT_LOOK) continue;
        // it has seen this car, lets it go and has the distance to stop
        const mc = this._byId[m];
        if (mc && mc.id === m && mc.why === WHY.JUNCTION && mc.blockedBy === c.id && (v * v) / 8 < dist + 0.5) continue;
        let to = occ.next[m];
        if (to < 0) to = this._straight(inc);
        if (to >= 0 && g.conflicts(deIn, deOut, inc, to)) return false;
      }
    }
    return true;
  }

  /** The exit a vehicle arriving on `inc` takes when it does not say: the straightest one. */
  _straight(inc) {
    const g = this.g;
    const node = g.endNode(inc);
    let best = -1;
    let bestT = Infinity;
    for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
      const o = g.adj[p];
      if (o === (inc ^ 1) || !g.deLanes[o]) continue;
      const t = Math.abs(g.turn(inc, o));
      if (t < bestT) {
        bestT = t;
        best = o;
      }
    }
    return best;
  }

  /** Must `in1 -> out1` give way to `in2 -> out2`? (occupancy.js rules: lights or `graph.yields`). */
  _givesWay(in1, out1, in2, out2, lights) {
    const g = this.g;
    if (!lights) return g.yields(in1, out1, in2, out2);
    const t1 = g.turn(in1, out1);
    const t2 = g.turn(in2, out2);
    if (t1 < -0.5 && t2 >= -0.5) return true;
    if (t2 < -0.5 && t1 >= -0.5) return false;
    if (out1 === out2) return Math.abs(t1) > Math.abs(t2) + 0.3 || (Math.abs(Math.abs(t1) - Math.abs(t2)) <= 0.3 && in1 > in2);
    return g.yields(in1, out1, in2, out2);
  }

  /** Is the car `m` of mine at least `FAR_OFF` seconds away from `c`, which drives out in front of it? */
  _farOff(m, c) {
    const o = m >= 0 ? this._byId[m] : null;
    if (!o || o.id !== m) return false;
    return Math.hypot(o.x - c.x, o.z - c.z) - 9 > FAR_OFF * o.v;
  }

  /** Another of my cars alongside, from another lane of the same edge, makes the same move into the same lane. */
  _mergeYield(c) {
    const cur = c.cur;
    if (cur.toEnd() > 25) return null;
    for (let i = 0; i < this.cars.length; i++) {
      const o = this.cars[i];
      if (o === c) continue;
      const oc = o.cur;
      if (oc.onConn || oc.de !== cur.de || oc.lane === cur.lane || oc.next !== cur.next || oc.nextLane !== cur.nextLane) continue;
      const ds = oc.s - cur.s;
      if (ds > c.L + 2 || ds < -o.L) continue;
      if (ds > 0.5 || (Math.abs(ds) <= 0.5 && o.serial < c.serial)) return o;
    }
    return null;
  }

  /** Put every car into the spatial hash (once per step, before driving). */
  _hashCars() {
    const head = this._hHead;
    head.fill(-1);
    const cars = this.cars;
    if (this._hNext.length < cars.length) this._hNext = new Int32Array(cars.length * 2);
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      c._idx = i;
      const b = hashCell(Math.floor(c.x / CELL), Math.floor(c.z / CELL));
      this._hNext[i] = head[b];
      head[b] = i;
    }
  }

  /**
   * The bodies of the buses and trams near the area, section by section, and before the first section of a moving
   * one the way it covers in the next second or so (once a step, before driving). The register knows them by lane;
   * a tram that crosses a junction on its own rails, or a bus that pulls out over two lanes, is in no lane of the
   * car that turns into it.
   */
  _gatherBig() {
    const t = this.transit;
    let n = 0;
    const all = t && t.vehicles;
    if (all) {
      const list = this._big;
      const r2 = (this.radius + 40) * (this.radius + 40);
      for (let k = 0; k < all.length; k++) {
        const v = all[k];
        const p = v.pose;
        const info = v.def.sections;
        if (!p || !info) continue;
        const ax = p.sx[0] - this.cx;
        const az = p.sz[0] - this.cz;
        if (ax * ax + az * az > r2) continue;
        for (let i = 0; i < info.length; i++) {
          const o = list[n] || (list[n] = { x: 0, y: 0, z: 0, bx: 0, bz: 0, L: 0, W: 0, v: 0, reach: false, who: null });
          n++;
          o.who = v;
          o.x = p.sx[i];
          o.y = v.cy;
          o.z = p.sz[i];
          o.bx = -Math.sin(p.yaw[i]);
          o.bz = -Math.cos(p.yaw[i]);
          o.L = info[i].L;
          o.W = v.def.hw * 2;
          o.v = v.v;
          o.reach = false;
        }
        // round a bend the parts of a long one come after on a chord, inside the way of its nose
        for (let i = 1; i < info.length; i++) {
          let turn = Math.abs(p.yaw[i] - p.yaw[i - 1]) % (2 * Math.PI);
          if (turn > Math.PI) turn = 2 * Math.PI - turn;
          if (turn < 0.12) continue;
          const dx = p.sx[i - 1] - p.sx[i];
          const dz = p.sz[i - 1] - p.sz[i];
          const l = Math.hypot(dx, dz) || 1;
          const o = list[n] || (list[n] = { x: 0, y: 0, z: 0, bx: 0, bz: 0, L: 0, W: 0, v: 0, reach: false, who: null });
          n++;
          o.who = v;
          o.x = (p.sx[i] + p.sx[i - 1]) / 2;
          o.y = v.cy;
          o.z = (p.sz[i] + p.sz[i - 1]) / 2;
          o.bx = dx / l;
          o.bz = dz / l;
          o.L = l;
          o.W = v.def.hw * 2;
          o.v = v.v;
          o.reach = false;
        }
        // a bus that asks to be let into the lane beside it: who comes up from behind there leaves it the room
        if (v.asks) {
          const o = list[n] || (list[n] = { x: 0, y: 0, z: 0, bx: 0, bz: 0, L: 0, W: 0, v: 0, reach: false, who: null });
          n++;
          o.who = v;
          o.bx = v.headingX;
          o.bz = v.headingZ;
          o.x = p.sx[0] - o.bz * BIG_ASKS * v.asks - o.bx * 2.5;
          o.y = v.cy;
          o.z = p.sz[0] + o.bx * BIG_ASKS * v.asks - o.bz * 2.5;
          o.L = info[0].L + 5;
          o.W = 1.9;
          o.v = v.v;
          o.reach = false;
        }
        // the way it covers in the next second and a half, along its rails or its lane, bend and all
        if (v.v > 1.5) {
          const go = Math.min(16, v.v * BIG_AHEAD);
          for (let d = 1.6; d < go; d += 3) {
            if (!this.transit.bodyAt || !this.transit.bodyAt(v, d, 3.2, _B)) break;
            const o = list[n] || (list[n] = { x: 0, y: 0, z: 0, bx: 0, bz: 0, L: 0, W: 0, v: 0, reach: false, who: null });
            n++;
            o.who = v;
            o.x = _B.x;
            o.y = v.cy;
            o.z = _B.z;
            o.bx = _B.bx;
            o.bz = _B.bz;
            o.L = 3.2;
            o.W = v.def.hw * 2;
            o.v = v.v;
            o.reach = true;
          }
        }
      }
    }
    this._bigN = n;
  }

  /**
   * Metres to the rails this car is about to cross or to turn onto when a tram comes along them before the car would
   * be over (Infinity: none comes). Trams have the right of way over whoever turns, and over everybody where there
   * are no lights; the driver waits beside the rails, wherever that is (the pieces inside a junction are too short
   * to have a line). A tram that stands at its stop or before a light does not count.
   */
  _tramGap(c, v) {
    const T = this.transit;
    if (T === null || !T.bodyAt || c.cur.next < 0) return Infinity;
    const list = T.vehicles;
    const O = this._own;
    let own = 0;
    let best = Infinity;
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (b.def.mode !== 'tram' || b.v < 1 || !b.pose) continue;
      if (b.why === BIG_WHY_LIGHT || b.why === BIG_WHY_STOP) continue; // (it brakes for its light, or its stop)
      const bv = b.v;
      const dx = b.pose.sx[0] - c.fx;
      const dz = b.pose.sz[0] - c.fz;
      const far = bv * TRAM_TIME + 12;
      if (dx * dx + dz * dz > (far + 15) * (far + 15) || Math.abs(b.cy - c.y) > 4.5) continue;
      if (own === 0) {
        own = this._ownWay(c);
        this._meAt.L = c.L;
        this._meAt.W = c.W;
        // straight on from the line of a junction with lights: the lights see to it
        const e = (own - 1) * OWN_N;
        if (!c.cur.onConn && O[2] * O[e + 2] + O[3] * O[e + 3] > 0.6 && this.signals && this.signals.controls(c.cur.de)) return Infinity;
      }
      // where the two bodies would meet: the first and the last of my metres, and how far it has to there
      const T0 = this._bigAt;
      const me = this._meAt;
      const L = b.def.sections[0].L;
      const reach = (L + c.L) / 2 + 1.5;
      let k0 = own;
      let k1 = -1;
      let to = Infinity;
      let onRails = false;
      let inIt = false;
      for (let d = 0; d < far; d += TRAM_STEP) {
        if (!T.bodyAt(b, d, L, T0)) break;
        T0.W += TRAM_WIDE;
        for (let k = 0; k < own; k++) {
          const o = k * OWN_N;
          me.bx = O[o + 2];
          me.bz = O[o + 3];
          me.x = O[o] - me.bx * (c.L / 2);
          me.z = O[o + 1] - me.bz * (c.L / 2);
          const ax = me.x - T0.x;
          const az = me.z - T0.z;
          if (ax * ax + az * az > reach * reach) continue;
          // (along with it: the leader ahead sees to that)
          const cos = me.bx * T0.bx + me.bz * T0.bz;
          if (cos > 0.85 || !probeHits(me, 0, T0)) continue;
          if (cos < -0.85 && k === own - 1) onRails = true;
          if (k < k0) k0 = k;
          if (k > k1) k1 = k;
          if (k === 0 && !inIt) {
            T0.W -= TRAM_WIDE;
            inIt = probeHits(me, 0, T0);
            T0.W += TRAM_WIDE;
          }
          if (d < to) to = d;
        }
      }
      // (in its way already: on, out of it; its own lane lies on the rails there: no crossing)
      if (k1 < 0 || inIt || onRails) continue;
      if (to / bv < (O[k1 * OWN_N + 4] + 1.5) / Math.max(v, 3.5) + 0.8) best = Math.min(best, Math.max(0, O[k0 * OWN_N + 4] - TRAM_BEFORE));
    }
    return best;
  }

  /**
   * How far a bus or a tram can go on (up to `far` metres) before it stands in the way that a car takes out of the
   * junction (TransitSim: a car that turns across its way gets out when there is room left for it).
   */
  leavesWay(c, b, far) {
    if (c.cur.next < 0) return far;
    const n = this._ownWay(c);
    const O = this._own;
    const T0 = this._bigAt;
    const me = this._meAt;
    const L = b.def.sections[0].L;
    const reach = (L + c.L) / 2 + 1;
    me.L = c.L;
    me.W = c.W;
    for (let d = 0; d < far; d += 1) {
      if (!this.transit.bodyAt(b, d, L, T0)) break;
      T0.W += 0.5;
      for (let k = 0; k < n; k++) {
        const o = k * OWN_N;
        me.bx = O[o + 2];
        me.bz = O[o + 3];
        me.x = O[o] - me.bx * (c.L / 2);
        me.z = O[o + 1] - me.bz * (c.L / 2);
        const ax = me.x - T0.x;
        const az = me.z - T0.z;
        if (ax * ax + az * az < reach * reach && me.bx * T0.bx + me.bz * T0.bz < 0.7 && probeHits(me, 0, T0)) return Math.max(0, d - 1);
      }
    }
    return far;
  }

  /** The car that stands across the way `c` drives through the junction before it, null: none. */
  _standsAcross(c) {
    const cur = c.cur;
    if (cur.next < 0) return null;
    const n = this._ownWay(c);
    const O = this._own;
    const me = this._meAt;
    me.L = c.L;
    me.W = c.W;
    const cars = this.cars;
    for (let i = 0; i < cars.length; i++) {
      const o = cars[i];
      if (o === c || o.v > 0.5 || Math.abs(o.y - c.y) > 2.5) continue;
      const dx = o.x - c.x;
      const dz = o.z - c.z;
      if (dx * dx + dz * dz > 400 || dx * c.bx + dz * c.bz < 0) continue;
      for (let k = 0; k < n; k++) {
        const q = k * OWN_N;
        if (O[q + 4] < 1) continue;
        if (O[q + 4] > ACROSS_FAR) break;
        me.bx = O[q + 2];
        me.bz = O[q + 3];
        // (one that goes the same way is the queue it joins)
        if (me.bx * o.bx + me.bz * o.bz > 0.7) continue;
        me.x = O[q] - me.bx * (c.L / 2);
        me.z = O[q + 1] - me.bz * (c.L / 2);
        if (probeHits(me, 0, o)) return o;
      }
    }
    return null;
  }

  /** The way of a car over its next metres, a point every `OWN_STEP` in `_own`: x, z, heading x, z, metres from its nose. */
  _ownWay(c) {
    const g = this.g;
    const O = this._own;
    const cur = c.cur;
    let n = 0;
    let base = 0;
    let from = cur.de;
    let to = cur.next;
    let lane = cur.nextLane;
    let conn = cur.conn;
    let d0 = cur.d;
    const put = (d) => {
      const o = n++ * OWN_N;
      O[o] = _S2.x;
      O[o + 1] = _S2.z;
      O[o + 2] = _S2.hx;
      O[o + 3] = _S2.hz;
      O[o + 4] = d;
    };
    if (!cur.onConn) {
      const off = g.laneOffset(from, cur.lane) + cur.shift + cur.offset;
      const end = Math.max(0, cur.toEnd());
      for (let d = 0; d < end && d < OWN_MAX; d += OWN_STEP) {
        g.sample(from, cur.s + d, off, _S2, 0);
        put(d);
      }
      if (end >= OWN_MAX) return n;
      base = end;
      d0 = 0;
      conn = this._conn;
      g.connect(from, off, to, g.laneOffset(to, lane), conn, 0);
    }
    for (let i = 0; ; i++) {
      const off = g.laneOffset(to, lane);
      const a = g.laneStart(to);
      const all = conn.length + Math.max(0, g.laneEnd(to) - a);
      for (let d = d0; d < all; d += OWN_STEP) {
        if (base + d - d0 > OWN_MAX || (n + 1) * OWN_N > O.length) return n;
        if (d < conn.length) g.sampleConnection(conn, d, _S2);
        else g.sample(to, a + d - conn.length, off, _S2, 0);
        put(base + d - d0);
      }
      base += all - d0;
      d0 = 0;
      if (i >= c.thruN) return n;
      from = to;
      to = c.thru[i];
      lane = g.laneInto(from, lane, to);
      conn = this._conn;
      g.connect(from, off, to, g.laneOffset(to, lane), conn, 0);
    }
  }

  /** Room in front of the bonnet up to a bus or a tram across the way of the car (Infinity: none). Sets `_geoSpeed`. */
  _bigLeader(c, v) {
    c.geoBig = null;
    if (this._bigN === 0 || c.thruT > 0) return Infinity;
    const ext = Math.max(1.2, v * 1.1 + 0.6);
    let best = Infinity;
    for (let i = 0; i < this._bigN; i++) {
      const o = this._big[i];
      const dx = o.x - c.x;
      const dz = o.z - c.z;
      if (dx > 34 || dx < -34 || dz > 34 || dz < -34 || Math.abs(o.y - c.y) > 4.5) continue;
      const fwd = dx * c.bx + dz * c.bz;
      const cos = o.bx * c.bx + o.bz * c.bz;
      const along = (o.L / 2) * Math.abs(cos) + (o.W / 2) * Math.abs(-o.bz * c.bx + o.bx * c.bz);
      // (what lies behind the middle of the car is not in its way)
      if (fwd + along <= 0 || !probeHits(c, ext, o)) continue;
      if (o.reach) {
        // the way it is about to cover: only across mine, and not once my nose is past the middle of it (then I
        // clear it, and it brakes)
        if (cos < -0.7 || fwd < c.L / 2 - 0.4) continue;
        // (it runs beside me and swings over my way further on: the one whose nose is behind waits)
        if (cos > 0.5 && (this._noseAhead(c, o.who) > 1 || (cos > 0.7 && this.backUp.clearWay(c, o, Math.max(4.5, ext))))) continue;
      } else if (probeHits(c, 0, o) && depthOf(c, 0.4, o) <= depthOf(c, 0, o) + 0.01) continue; // (touching it: past it or out, not in)
      else if (o.v < 0.3 && v < 3.5 && cos < 0.9 && this.backUp.clearWay(c, o)) continue; // (it stands: round its corner)
      let gap = Math.max(0, fwd - c.L / 2 - along);
      if (gap < best) gap = Math.max(gap, reachOf(c, ext, o) - 1);
      if (gap < best) {
        best = gap;
        c.geoBig = o.who;
        this._geoId = -1;
        // (before the way it is about to cover: a halt, also when it runs beside me; a leader only once it is ahead)
        this._geoSpeed = o.reach && (cos < 0.95 || this._noseAhead(c, o.who) > -o.who.def.sections[0].L) ? 0 : Math.max(0, o.v * cos);
        this._geoCos = cos;
      }
    }
    return best;
  }

  /** How far the front bumper of a car is ahead of the front of a bus or a tram, along the heading of the latter. */
  _noseAhead(c, big) {
    const p = big.pose;
    const hx = -Math.sin(p.yaw[0]);
    const hz = -Math.cos(p.yaw[0]);
    return (c.x + (c.bx * c.L) / 2 - p.sx[0]) * hx + (c.z + (c.bz * c.L) / 2 - p.sz[0]) * hz - big.def.sections[0].L / 2;
  }

  /**
   * The nearest of my cars whose body is in the way of this one's next metres (an oriented-box test), when
   * this one has to give way to it; Infinity when none. Sets `_geoSpeed`.
   */
  _geoLeader(c, v) {
    // the last resort against a lock (`_giveUp`): through the car in the way
    if (c.thruT > 0) return Infinity;
    const ext = Math.max(1.2, v * 1.1 + 0.6);
    const committed = c.cur.onConn || c.commitDe === c.cur.de;
    const cars = this.cars;
    const { edgeBridge, edgeA, edgeB } = this.g;
    const ec = c.cur.de >> 1;
    const ix = Math.floor(c.x / CELL);
    const iz = Math.floor(c.z / CELL);
    let best = Infinity;
    this._geoSpeed = 0;
    this._geoAcc = 0;
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        for (let k = this._hHead[hashCell(ix + di, iz + dj)]; k >= 0; k = this._hNext[k]) {
          const o = cars[k];
          if (o === c || o._idx !== k) continue;
          // a car standing at its own stop line waits outside the junction: one already crossing goes on
          // unless the waiting car's nose is really in its way (the graph's stop line a little inside another
          // approach's curve); a lock of the two is broken by `geoWait` below
          const dx = o.x - c.x;
          const dz = o.z - c.z;
          if (dx * dx + dz * dz > 225 || Math.abs(o.y - c.y) > 2.5) continue;
          const fwd = dx * c.bx + dz * c.bz;
          if (fwd <= 0) continue;
          if (this.geoSkipWaiting && committed && o.v < 0.5 && !o.cur.onConn && o.cur.toStop() < 2.5 && o.commitDe !== o.cur.de && (!probeHits(c, ext, o) || this.backUp.clearWay(c, o, ext))) continue;
          // a road that crosses a bridge with no node between them passes under it, whatever the heights say
          // (the low ends of the baked decks: the embankments under Liteyny Bridge)
          const eo = o.cur.de >> 1;
          if (edgeBridge[eo] !== edgeBridge[ec] && edgeA[eo] !== edgeA[ec] && edgeA[eo] !== edgeB[ec] && edgeB[eo] !== edgeA[ec] && edgeB[eo] !== edgeB[ec]) continue;
          if (!probeHits(c, ext, o)) continue;
          // (one that stands beside the way it turns: past it)
          if (o.v < 0.3 && this.backUp.clearWay(c, o, v < 3.5 ? 4.5 : ext)) continue;
          // (one that comes towards this one, on its own side of a bend)
          if (o.v >= 0.3 && v >= 3.5 && o.bx * c.bx + o.bz * c.bz < -0.5 && this._passesBy(c, o, ext)) continue;
          // both in each other's way (converging): the one whose very next step is free goes first; when
          // that does not decide, the one further behind gives way
          const fwdO = -dx * o.bx - dz * o.bz;
          if (fwdO > 0 && probeHits(o, Math.max(1.2, o.v * 1.1 + 0.6), c)) {
            // what each would hit within the next half second
            const mine = probeHits(c, Math.max(0.4, v * 0.6), o);
            const theirs = probeHits(o, Math.max(0.4, o.v * 0.6), c);
            if (!mine && theirs) continue;
            if (mine && theirs) {
              // (who has the right of way still does not drive into one that stands there; touching it, only out of it)
              if (probeHits(c, 0, o)) {
                if (depthOf(c, 0.4, o) <= depthOf(c, 0, o) + 0.01) continue;
              } else if (o.serial > c.serial && o.v > 0.5 && !probeHits(c, 0.35, o)) continue;
            } else if (!mine && !theirs && (fwdO > fwd || (fwdO === fwd && o.serial > c.serial))) continue;
          }
          const along = (o.L / 2) * Math.abs(o.bx * c.bx + o.bz * c.bz) + (o.W / 2) * Math.abs(-o.bz * c.bx + o.bx * c.bz);
          let gap = fwd - c.L / 2 - along;
          // (the box around a body that stands askew reaches further than the body: how far the nose really goes)
          if (gap < best && along > o.W / 2 + 0.2) gap = Math.max(gap, reachOf(c, ext, o) - 0.3);
          if (gap < best) {
            best = gap;
            this._geoId = o.id;
            const cos = o.bx * c.bx + o.bz * c.bz;
            this._geoSpeed = Math.max(0, o.v * cos);
            this._geoCos = cos;
            this._geoAcc = cos > 0.5 ? o.acc : 0;
          }
        }
      }
    }
    return best;
  }

  /** Does `o`, on its way towards `c`, stay clear of the way `c` drives over the next `ext` metres: now and in a second? */
  _passesBy(c, o, ext) {
    if (!this.backUp.clearWay(c, o, ext)) return false;
    const b = this._meAt;
    b.L = o.L;
    b.W = o.W;
    b.bx = o.bx;
    b.bz = o.bz;
    for (let t = 0.4; t < 1.1; t += 0.3) {
      b.x = o.x + o.bx * o.v * t;
      b.z = o.z + o.bz * o.v * t;
      if (!this.backUp.clearWay(c, b, ext)) return false;
    }
    return true;
  }

  /** Gap to the player standing in front of the car (Infinity when not in the way). */
  /** Is `de` on the way to the barrier of a bridge that is closed to traffic now (or the bridge edge itself)? */
  _gateClosed(de) {
    const dr = this.draw;
    if (dr === null || !dr.any) return false;
    const t = this._drawT;
    const gate = t.leadGate[de];
    if (gate >= 0) return dr.closed[t.gateB[gate]] !== 0;
    const b = t.spanB[de];
    return b >= 0 && dr.closed[b] !== 0;
  }

  /** How many cars should wait before each barrier now: the share of the hour of what the approach holds. */
  _gateTargets() {
    const dr = this.draw;
    const gw = this._gateWant;
    if (dr === null) return;
    const t = this._drawT;
    for (let i = 0; i < gw.length; i++) {
      const b = t.gateB[t.gateList[i]];
      gw[i] = dr.closed[b] ? Math.round(Math.min(60, t.room[i]) * dr.queueShare(b) * Math.min(1.5, this.density)) : 0;
    }
  }

  /**
   * The attraction of a way out that leads to the barrier of a raised bridge and nowhere else: strong while the
   * queue there is shorter than the hour's (life.md 3.4: 20-60 cars per approach), next to nothing once it is
   * as long: everybody else drives round by a bridge that is down.
   */
  _gateFactor(o) {
    const dr = this.draw;
    if (dr === null || !dr.any) return 1;
    const t = this._drawT;
    const gate = t.leadGate[o];
    if (gate < 0 || !dr.closed[t.gateB[gate]]) return 1;
    const i = this._gateIdx.get(gate);
    return this._gateHave[i] < this._gateWant[i] ? GATE_PULL : GATE_FULL;
  }

  /**
   * Room up to the stop line before the barrier of a raised bridge (Infinity: none ahead, or the car is past
   * it and clears the span). Marks the car as one of the queue (`gateQ`: the gate edge) while it is on the way
   * to a closed barrier.
   */
  _gateGap(c, v) {
    c.gateQ = -1;
    const dr = this.draw;
    if (dr === null || !dr.any) return Infinity;
    const t = this._drawT;
    const cur = c.cur;
    const g = this.g;
    const de = cur.onConn ? cur.next : cur.de;
    if (de < 0) return Infinity;
    const gate = t.leadGate[de];
    if (gate < 0) {
      c.gatePass = -1;
      return Infinity;
    }
    const b = t.gateB[gate];
    if (!dr.closed[b]) return Infinity;
    // the front along `de`
    const s = cur.onConn ? g.laneStart(de) - (cur.conn.length - cur.d) : cur.s;
    const d = de === gate ? t.gateS[gate] - s : g.edgeLen[de >> 1] - s + t.leadDist[de];
    if (d < -1.5) return Infinity;
    if (c.gatePass === gate) return Infinity;
    // the barrier comes down in front of the bonnet: a car too close to stop drives on over the bridge
    if (dr.since[b] < GATE_LATE && d < (v * v) / (2 * B_GATE)) {
      c.gatePass = gate;
      return Infinity;
    }
    c.gateQ = gate;
    return Math.max(0, d);
  }

  /**
   * A barrier whose way in begins beyond the area (Trinity Bridge: 500 m of deck before it, as one stretch): nobody
   * can turn onto it here, so those who join its queue come in on the stretch itself, far off and out of sight.
   */
  _joinQueues() {
    const t = this._drawT;
    const g = this.g;
    const R = this.effRadius;
    for (let i = 0; i < t.gateList.length; i++) {
      if (this._gateHave[i] >= this._gateWant[i]) continue;
      const chain = t.chains[i];
      for (let q = 0; q < chain.length; q++) {
        const de = chain[q];
        if (this._candIdx[de] < 0) break;
        const n = g.startNode(de);
        if (Math.hypot(g.nodeX[n] - this.cx, g.nodeZ[n] - this.cz) < R) continue;
        this._toQueue = true;
        if (this._spawnOne(false, de, Math.min(150, R * 0.5))) this._gateHave[i]++;
        this._toQueue = false;
        break;
      }
    }
  }

  /**
   * On a fresh area: the queues before the barriers of the raised bridges, standing as they would after the
   * time the bridge has been closed (bumper to bumper from the stop line back, engine idling).
   */
  _fillQueues() {
    const dr = this.draw;
    if (dr === null || !dr.any) return 0;
    const t = this._drawT;
    const g = this.g;
    const r = this.rng;
    this._gateTargets();
    let placed = 0;
    for (let i = 0; i < t.gateList.length; i++) {
      let left = this._gateWant[i];
      if (left <= 0) continue;
      const chain = t.chains[i];
      for (let q = 0; q < chain.length && left > 0; q++) {
        const de = chain[q];
        if (this._candIdx[de] < 0) break;
        const lanes = g.carLanes(de);
        if (lanes <= 0) break;
        const sTop = q === 0 ? t.gateS[de] : g.laneEnd(de) - 0.5;
        const sMin = g.laneStart(de) + 0.5;
        const tier = streetTier(g, de >> 1);
        // lane by lane a row at a time, so that the queue is as long in every lane
        const front = [];
        for (let lane = 0; lane < lanes; lane++) front.push(sTop - r.range(0, 0.8));
        let open = lanes;
        while (left > 0 && open > 0) {
          open = 0;
          for (let lane = 0; lane < lanes && left > 0; lane++) {
            if (front[lane] === -1) continue;
            const look = pickMovingVehicle(r, { hour: this.hour, dayOfYear: this.dayOfYear, wetness: this.wetness, tier, nevsky: false });
            const L = BODY[look.type].L;
            const sF = front[lane];
            if (sF - L < sMin) {
              front[lane] = -1;
              continue;
            }
            open++;
            front[lane] = sF - L - r.range(QUEUE_GAP[0], QUEUE_GAP[1]);
            g.sample(de, sF, g.laneOffset(de, lane), _S, 1);
            const x = _S.x - _S.hx * (L / 2);
            const z = _S.z - _S.hz * (L / 2);
            if (Math.hypot(x - this.cx, z - this.cz) > this.effRadius * 1.2) continue;
            if (this.playerOn && Math.hypot(x - this.px, z - this.pz) < FILL_PLAYER_CLEAR + L / 2) continue;
            if (this.occ.leader(de, lane, sF - L - 1.5, -1, _info) && _info.gap < L + 2.5) continue;
            const c = this._addCar(de, lane, sF, look);
            c.gateQ = chain[0];
            if (this.onSpawn) this.onSpawn(c);
            left--;
            placed++;
          }
        }
      }
    }
    return placed;
  }

  /** The walkers on a carriageway near the area, for `_walkerGap` (once a step). */
  _gatherWalkers() {
    const w = this.walkers;
    let n = 0;
    if (w && w.key1 && w.key2) {
      const r = this.radius + 30;
      const r2 = r * r;
      const cx = this.cx;
      const cz = this.cz;
      const k1 = w.key1;
      const k2 = w.key2;
      const moving = !!(w.hx && w.hz && w.v);
      const cs = w.cursors || null;
      const road = this._onRoad || (this._onRoad = new OnRoad(this.nav.streets));
      road.scan(w, cx, cz, 170 * 170);
      for (let i = 0, cap = Math.min(w.cap, k1.length); i < cap && n < WALKERS; i++) {
        if ((k1[i] < 0 && k2[i] < 0 && !road.on(i)) || w.mode[i] === 0) continue;
        const dx = w.x[i] - cx;
        const dz = w.z[i] - cz;
        if (dx * dx + dz * dz > r2) continue;
        this._wx[n] = w.x[i];
        this._wy[n] = w.y[i];
        this._wz[n] = w.z[i];
        const sp = moving ? w.v[i] : 0;
        this._wvx[n] = moving ? w.hx[i] * sp : 0;
        this._wvz[n] = moving ? w.hz[i] * sp : 0;
        // the line of the crossing they are on (nav/cursor.js `WalkCursor.step`), where the crowd shows it
        const cu = cs ? cs[i] : null;
        const st = cu && cu.onStep ? cu.step : null;
        let len = 0;
        if (st && st.cross !== 0) {
          const ux = st.x1 - st.x0;
          const uz = st.z1 - st.z0;
          len = Math.hypot(ux, uz);
          if (len > 1) {
            this._wbx[n] = st.x0;
            this._wbz[n] = st.z0;
            this._wbux[n] = ux / len;
            this._wbuz[n] = uz / len;
          }
        }
        this._wbl[n] = len > 1 ? len : 0;
        n++;
      }
    }
    // (-1: nobody can tell where the people are; the register of the crossings alone counts then)
    this._wn = w ? n : -1;
  }

  /**
   * Room in front of the bonnet up to the nearest walker on the carriageway who is in the car's path, or will
   * have walked into it by the time the car has passed where they are (Infinity: nobody): the last guard, by
   * where people really are and where they are heading, behind the rules of the crossings.
   */
  _walkerGap(c, v) {
    const n = this._wn;
    this._walkHard = Infinity;
    if (n <= 0) return Infinity;
    const far = Math.max(5, (v * v) / (2 * B_SEEN) + v * 0.5 + 3);
    const farB = far + BAND_AHEAD;
    const stopD = (v * v) / (2 * B_PEDS);
    const half = c.W / 2 + 0.45;
    const back = v < 3 ? -c.L : -0.3;
    const hx = c.hx;
    const hz = c.hz;
    const X = this._wx;
    const Z = this._wz;
    let best = Infinity;
    for (let i = 0; i < n; i++) {
      const dx = X[i] - c.fx;
      const dz = Z[i] - c.fz;
      const fwd = dx * hx + dz * hz;
      if (fwd > farB || fwd < back) continue;
      const lat = dz * hx - dx * hz;
      const vl = this._wvz[i] * hx - this._wvx[i] * hz;
      if (fwd < -0.3) {
        // beside the body or against it: a driver who sees somebody squeeze past the wing stands still
        if (Math.abs(this._wy[i] - c.fy) > 2.2) continue;
        if (lat > half || lat < -half) {
          const lat2 = lat + vl * 1.2;
          if ((lat2 > half && lat > 0) || (lat2 < -half && lat < 0)) continue;
        }
        this._walkHard = 0;
        return 0;
      }
      if (lat > half || lat < -half) {
        // beside the path: do they walk into it before the car is past?
        const t = Math.min(4, (fwd + c.L + 0.5) / (v > 1 ? v : 1));
        const lat2 = lat + vl * t;
        if ((lat2 > half && lat > 0) || (lat2 < -half && lat < 0)) continue;
      }
      if (Math.abs(this._wy[i] - c.fy) > 2.2) continue;
      // (the body itself would touch them: that step is not driven, however hard it stops the car; one at arm's
      // length beside its way is only braked for)
      if (fwd - 0.5 < this._walkHard) {
        const hw = c.W / 2 + 0.12;
        const l1 = lat + (vl * fwd) / (v > 1 ? v : 1);
        const l2 = lat + (vl * (fwd + c.L)) / (v > 1 ? v : 1);
        if (!((l1 > hw && l2 > hw) || (l1 < -hw && l2 < -hw))) this._walkHard = Math.max(0, fwd - 0.5);
      }
      // the band they cross in: the nose stays out of all of it while the car can still stop before it (else
      // it stops in the band a step short of the first of them, and the rest of them walk into its wings)
      let near = Infinity;
      const bl = this._wbl[i];
      if (bl > 0) {
        const ux = this._wbux[i];
        const uz = this._wbuz[i];
        const d0 = (c.fz - this._wbz[i]) * ux - (c.fx - this._wbx[i]) * uz;
        const dn = hz * ux - hx * uz;
        if ((d0 > BAND_HALF && dn < -0.25) || (d0 < -BAND_HALF && dn > 0.25)) {
          const enter = ((d0 > 0 ? d0 : -d0) - BAND_HALF) / (dn > 0 ? dn : -dn);
          // where it would drive into it: on the crossing itself, not beyond its ends
          const al = (c.fx + hx * enter - this._wbx[i]) * ux + (c.fz + hz * enter - this._wbz[i]) * uz;
          if (al > -1 && al < bl + 1 && enter < fwd && enter - BAND_SHORT >= stopD) near = enter + 0.8 - BAND_SHORT;
        }
      }
      if (fwd <= far) {
        // one who comes towards the bonnet as well as across it (a turn meets the crossing at an angle) is
        // nearer by the time they are out of the way
        let f = fwd;
        const va = this._wvx[i] * hx + this._wvz[i] * hz;
        if (va < -0.05) {
          const tOut = vl > 0.2 ? (half - lat) / vl : vl < -0.2 ? (lat + half) / -vl : 3;
          f += va * (tOut < 0 ? 0 : tOut > 3 ? 3 : tOut);
        }
        if (f < near) near = f;
      }
      if (near < best) best = near;
    }
    const sweep = this._sweepGap(c, v);
    if (sweep < this._walkHard) this._walkHard = sweep;
    const gap = best < Infinity ? Math.max(0, best - 0.8) : Infinity;
    return sweep < gap ? sweep : gap;
  }

  /**
   * In a turn the side of the body cuts the corner behind the nose (a van by a metre): the way left until it
   * meets a walker inside the turn. The body turns about a point beside its rear axle, `R` away; whoever will
   * be further from that point than the inner side is, and ahead of the side or the front, is met after a turn
   * of (their angle - the angle of the body's edge at their distance).
   */
  _sweepGap(c, v) {
    const sn = c.hz * c.bx - c.hx * c.bz; // sine of nose against body, > 0 to the right
    if (sn < 0.05 && sn > -0.05) return Infinity;
    const D = c.dRA;
    const cs = Math.max(0.2, c.hx * c.bx + c.hz * c.bz);
    const R = Math.max(c.W / 2 + 0.8, (D * cs) / (sn > 0 ? sn : -sn));
    const sg = sn > 0 ? 1 : -1;
    const nx = -c.bz * sg; // towards the inside of the turn
    const nz = c.bx * sg;
    const ox = c.rx + nx * R;
    const oz = c.rz + nz * R;
    const ri = R - c.W / 2 - 0.35;
    const ro = R + c.W / 2;
    const corner = Math.sqrt(ri * ri + D * D);
    const nose = Math.sqrt(R * R + D * D); // the nose's way per radian
    const far = 2.5 + (v * v) / (2 * B_PEDS);
    const reach = c.L + far + 3;
    let best = Infinity;
    for (let i = 0; i < this._wn; i++) {
      let px = this._wx[i] - c.x;
      let pz = this._wz[i] - c.z;
      if (px * px + pz * pz > reach * reach) continue;
      if (Math.abs(this._wy[i] - c.fy) > 2.2) continue;
      const still = this._wvx[i] === 0 && this._wvz[i] === 0;
      if (still && c.wait > 6) continue; // (each waits for the other: go on, slowly)
      px = this._wx[i] - ox;
      pz = this._wz[i] - oz;
      let gap = Infinity;
      // now, and where they will be when the edge gets there
      for (let k = 0, t = 0; k < 2; k++) {
        const x = px + this._wvx[i] * t;
        const z = pz + this._wvz[i] * t;
        const r = Math.sqrt(x * x + z * z);
        const al = x * c.bx + z * c.bz;
        const ra = -(x * nx + z * nz);
        if (ra <= 0) break;
        const edge = r < corner ? (r > ri ? Math.acos(ri / r) : 0) : Math.asin(Math.min(1, D / r));
        const d = (Math.atan2(al, ra) - edge) * nose;
        if (k === 0) {
          if (d < -0.3 || d > far + 4) break;
          t = Math.min(3, Math.max(0, d) / Math.max(v, 1));
          if (still) t = 0;
        }
        gap = r > ri && r < ro && d > -0.3 ? d : Infinity;
      }
      if (gap < best) best = gap;
    }
    return best < far ? Math.max(0, best - 0.4) : Infinity;
  }

  _playerGap(c) {
    if (!this.playerOn) return Infinity;
    const dx = this.px - c.fx;
    const dz = this.pz - c.fz;
    if (dx * dx + dz * dz > 45 * 45) return Infinity;
    if (Math.abs(this.py - c.fy) > 2.2) return Infinity;
    const fwd = dx * c.hx + dz * c.hz;
    const lat = -dx * c.hz + dz * c.hx;
    if (fwd < -0.3 || fwd > 40 || Math.abs(lat) > c.W / 2 + 0.55) return Infinity;
    return Math.max(0, fwd - 0.7);
  }

  _drive(c, dt) {
    const g = this.g;
    const cur = c.cur;
    const occ = this.occ;
    c.age += dt;
    if (c.laneT > 0) c.laneT -= dt;
    if (c.shortT > 0) c.shortT -= dt;
    if (c.hornT > 0) c.hornT -= dt;
    if (c.backing !== 0) {
      this._driveBack(c, dt);
      return;
    }
    // the next move
    if (!cur.onConn && cur.next < 0 && !c.leaving && cur.toEnd() < Math.max(LOOK, c.v * 6)) this._choose(c);
    // a car with nowhere to go (it was leaving the area here) that is still in sight looks again
    else if (c.leaving && cur.next < 0 && c.wait > 3 && !(g.nodeFlags[g.endNode(cur.de)] & NODE.BORDER)) {
      c.leaving = false;
      this._choose(c);
    }
    // past whoever it was passing: back to the lane of the move
    if (c.passId >= 0) {
      const p = c.passId;
      if (cur.onConn || !occ.alive[p] || occ.de[p] !== cur.de || occ.s[p] < cur.s - c.L - 3 || cur.toEnd() < 22) {
        c.passId = -1;
        if (!cur.onConn && cur.next >= 0) this._planLane(c);
      }
    }
    // lanes: to the lane of the move, out of a bus lane
    if (!cur.onConn && cur.shift === 0 && c.laneT <= 0 && c.passId < 0) {
      let want = c.keepLane && cur.toEnd() > 45 ? -1 : c.wantLane;
      if (c.haltDe === cur.de && c.halt <= 0) want = c.haltLane === cur.lane ? -1 : c.haltLane;
      else if (c.keepLane && want < 0) want = -1;
      else if (want < 0 && g.busLane(cur.de) && cur.lane === g.deLanes[cur.de] - 1 && c.turnSign <= 0 && g.carLanes(cur.de) > 0) want = g.carLanes(cur.de) - 1;
      // on a call: along the middle of the street, past the queues of the kerb lanes
      if (want < 0 && c.urgent && cur.lane > 0 && cur.next < 0 && cur.toEnd() > 90) want = cur.lane - 1;
      if (want >= 0 && want !== cur.lane) {
        const toEnd = cur.toEnd();
        const tl = cur.lane + (want > cur.lane ? 1 : -1);
        const over = Math.min(28, Math.max(10, Math.min(toEnd - 4, 6 + c.v * 1.6)));
        const fits = toEnd > 10 ? this._pullOut(c, over) : 0;
        if (fits > 0 && this._parkedIn(c, tl)) c.laneT = 0.4;
        else if (fits > 0 && this._laneFree(c, tl)) {
          cur.changeLane(tl, fits);
          c.laneT = 1.5;
          if (cur.lane === want) c.wantLane = -1;
        } else if (toEnd < 12 && cur.next >= 0) this._rechoose(c);
        else c.laneT = 0.4;
      } else if (want === cur.lane) c.wantLane = -1;
    }
    // acceleration
    const v = c.v;
    const vmax = this._vmax(c);
    // (above the speed of the place, a bend taken up at the last moment: off the pedal and the brakes, no stop)
    const aFree = Math.max(-B_SLOW, c.aMax * (1 - Math.pow(Math.min(v / Math.max(vmax, 0.5), 1.5), 4)));
    let a = aFree;
    // how far the nose may go in this step, and the speed of whoever sets that limit
    let hard = Infinity;
    let hardV = 0;
    const range = Math.max(50, v * 5);
    c.was = c.why;
    c.why = WHY.FREE;
    c.blockedBy = -1;
    let why = WHY.FREE;
    let by = -1;
    // the leader in the register, unless it is a car of mine that stands waiting for this one's body to get
    // out of its way (two that merge into one lane at a junction): then this one goes first
    // (`lo` is null for a bus, a tram or a carriage: they are not mine, but they are there)
    const led = cur.leader(occ, c.id, range, _lead);
    const lo = (led && this._byId[_lead.id]) || null;
    c.obst = false;
    if (led && !(_lead.gap < 4 && this._waitsForMe(_lead.id, c))) {
      const al = this._follow(aFree, c, v, _lead.gap - 0.5 - this._pass(c, _lead, lo), _lead.speed, lo !== null ? lo.acc : 0);
      if (al < a) {
        a = al;
        why = WHY.LEADER;
        by = _lead.id;
      }
      hard = _lead.gap - 0.6;
      hardV = _lead.speed;
      if (c.shortT <= 0) this._shorter(c, _lead);
    }
    // the car ahead of an ambulance moves over to the right, where there is a lane to move to
    if (c.urgent && lo !== null && lo.id === _lead.id && _lead.gap < URGENT_CLEAR && !cur.onConn && !lo.cur.onConn && lo.cur.de === cur.de && lo.cur.lane === cur.lane && !lo.urgent) {
      if (lo.wantLane < 0 && lo.cur.shift === 0 && cur.lane + 1 < g.carLanes(cur.de) && lo.turnSign >= 0 && lo.cur.toEnd() > 25) {
        lo.wantLane = cur.lane + 1;
        lo.laneT = 0;
        this.stats.madeWay++;
      }
    }
    const dStop = this._stopDistance(c);
    if (dStop < Infinity) {
      const as = this._toStop(aFree, c, v, dStop);
      if (as < a) {
        a = as;
        why = c.why;
        by = c.blockedBy;
      }
      if (dStop < hard) {
        hard = dStop;
        hardV = 0;
      }
    }
    // business at the kerb
    const hg = this.roles.haltGap(c, dt);
    if (hg < Infinity) {
      const ah = this._toStop(aFree, c, v, hg);
      if (ah < a) {
        a = ah;
        why = WHY.HALT;
        by = -1;
      }
      const hh = c.halt > 0 ? 0 : hg;
      if (hh < hard) {
        hard = hh;
        hardV = 0;
      }
    }
    // the barrier of a raised bridge
    const gg = this._gateGap(c, v);
    if (gg < Infinity) {
      const ab = this._toStop(aFree, c, v, gg);
      if (ab < a) {
        a = ab;
        why = WHY.BRIDGE;
        by = -1;
      }
      if (gg < hard) {
        hard = gg;
        hardV = 0;
      }
    }
    // where to beyond the next edge, in time to slow down for it
    if (cur.next >= 0 && !c.leaving && (c.known -= v * dt) < KNOWN) this._extend(c);
    // slow down for the turn ahead
    if (!cur.onConn && cur.next >= 0 && v > c.vTurn) {
      const d = Math.max(1, cur.toEnd());
      // (too late to get down to it before the bend: it brakes on into the bend)
      a = Math.min(a, Math.max(-B_SLOW, -(v * v - c.vTurn * c.vTurn) / (2 * d)));
    }
    // the queue and the turns beyond the next edge
    if (cur.next >= 0 && v > 3) {
      const af = this._farAhead(c, v, !led);
      if (af < Infinity && Math.max(FAR_MIN, aFree + af) < a) {
        a = Math.max(FAR_MIN, aFree + af);
        why = this._farId >= 0 ? WHY.LEADER : why;
        by = this._farId;
      }
      // (off the gas in good time, on the brake when it takes a brake)
      if (this._farTurn < -TURN_BRAKE && this._farTurn < a) a = Math.max(FAR_MIN, this._farTurn);
    }
    // anything of mine in front of the body, whatever lane or edge it is on (merges, crossing curves, edges
    // that run close together): the last guard against overlaps
    const geo = this._geoLeader(c, v);
    if (geo < Infinity) {
      // (short of one that drives across: it is still coming)
      const ag = this._follow(aFree, c, v, this._geoSpeed < 0.5 && v > 0.5 ? geo - ACROSS : geo, this._geoSpeed, this._geoAcc);
      if (ag < a) {
        a = ag;
        why = WHY.GEO;
        by = this._geoId;
      }
      if (geo - 0.15 < hard) {
        hard = geo - 0.15;
        hardV = this._geoCos > 0.97 ? this._geoSpeed : 0;
      }
    }
    const big = this._bigLeader(c, v);
    if (big < Infinity) {
      const ab = this._geoSpeed > 0.5 ? this._follow(aFree, c, v, big, this._geoSpeed, 0) : this._toStop(aFree, c, v, v > 0.5 ? big - ACROSS : big);
      if (ab < a) {
        a = ab;
        why = WHY.GEO;
        by = -1;
      }
      if (big - 0.15 < hard) {
        hard = big - 0.15;
        hardV = this._geoCos > 0.97 ? this._geoSpeed : 0;
      }
    }
    const tg = this._tramGap(c, v);
    if (tg < Infinity) {
      const at = this._toStop(aFree, c, v, tg);
      if (at < a) {
        a = at;
        why = WHY.MERGE;
        by = -1;
      }
    }
    const wg = this._walkerGap(c, v);
    if (wg < Infinity) {
      let aw = this._toStop(aFree, c, v, wg);
      if (this._walkHard > wg + 1) aw = Math.max(aw, -B_CALM);
      if (aw < a) {
        a = aw;
        why = WHY.PEDS;
        by = -1;
      }
      if (this._walkHard < hard) {
        hard = this._walkHard;
        hardV = 0;
      }
    }
    const pg = this._playerGap(c);
    if (pg < Infinity) {
      const ap = this._follow(aFree, c, v, pg + S0 * 0.5, 0, 0);
      if (ap < a) {
        a = ap;
        why = WHY.PLAYER;
        by = -1;
      }
      if (pg < hard) {
        hard = pg;
        hardV = 0;
      }
      if (v < 0.3) {
        c.playerWait += dt;
        if (c.playerWait > 3 + c.seed * 4 && c.hornT <= 0) {
          c.hornT = 5 + this.rng.next() * 6;
          if (this.horns.length < 8) this.horns.push(c);
        }
      }
      this.stats.blockedByPlayer++;
    } else c.playerWait = 0;
    c.why = why;
    c.blockedBy = by;
    if (c.thruT > 0) c.thruT -= dt;
    if (why !== WHY.GEO) c.geoBig = null;
    if (why === WHY.GEO && v < 0.3) {
      const w0 = c.geoWait;
      c.geoWait += dt;
      // once a second from the moment patience runs out: does one of the two back up?
      if (c.geoWait > BACK_AFTER && Math.floor(c.geoWait) !== Math.floor(w0) && this.backUp.consider(c)) return;
      if (c.geoWait > (c.seen ? GEO_GIVE_UP_SEEN : GEO_GIVE_UP) && this.backUp.locked(c)) {
        c.thruT = 8;
        c.geoWait = 0;
        this.stats.droveThrough++;
      }
    } else if (v > 2 || why !== WHY.GEO) {
      c.geoWait = 0;
      if (v > 4) c.backN = 0;
    }
    if (a < A_MIN) a = A_MIN;
    // the pedals take a moment
    const a0 = c.acc < -B_HARD ? -B_HARD : c.acc;
    if (a > a0 + JERK_UP * dt) a = v < 0.05 ? a : a0 + JERK_UP * dt;
    else if (a > -B_HARD && a < a0 - JERK_DOWN * dt) a = a0 - JERK_DOWN * dt;
    let v2 = v + a * dt;
    if (v2 < 0) v2 = 0;
    let ds = 0.5 * (v + v2) * dt;
    if (hard < Infinity) {
      // (behind somebody who drives on at nearly the same speed the gap opens by itself: brake, do not freeze)
      const lim = Math.max(0, hard, hardV > 1 && v < hardV * 1.4 ? Math.max(hardV * 0.9, v + A_MIN * dt) * dt : 0);
      if (ds > lim) {
        if (ds - lim > 0.25 * dt) this.stats.hardStops++;
        ds = lim;
        v2 = Math.min(v2, lim / Math.max(dt, 1e-3));
      }
    }
    c.acc = dt > 0 ? (v2 - v) / dt : 0;
    c.v = v2;
    // the car stands: count the wait, remember a stop sign served
    if (v2 < 2.5 && c.halt <= 0 && why !== WHY.LIGHT) c.stall += dt; // (nobody loses patience with a light)
    else c.stall = 0;
    if (v2 < 0.3) {
      // (waiting for a bridge to come down is no being stuck)
      if (c.gateQ < 0 && c.halt <= 0) c.wait += dt;
      if (!cur.onConn && cur.toStop() < 3) c.stoppedAt = cur.de;
    } else c.wait = 0;
    const prevYaw = c.yaw;
    const prevDe = cur.de;
    // closer to the kerb, or back to the middle of the lane
    if (cur.offset !== c.offTo && !cur.onConn && ds > 0) {
      const k = ds * (c.haltDe >= 0 ? 0.08 : 0.045);
      cur.offset = Math.abs(c.offTo - cur.offset) <= k ? c.offTo : cur.offset + Math.sign(c.offTo - cur.offset) * k;
    }
    // into a yard with a row of parked cars along the driveway, and out of it: past the row from the first metre
    if (cur.next >= 0 && !cur.onConn && ds > 0 && c.haltDe !== cur.next) {
      const y = this._yardShift(cur.next);
      cur.offsetTo = y !== 0 || c.yard ? y : NaN;
    }
    const ev = ds > 0 ? cur.advance(ds) : 0;
    if (ev === EV_HELD) c.held += dt;
    if (cur.de !== prevDe && !cur.onConn) {
      const y = this._yardShift(cur.de);
      if (y !== 0 || c.yard) c.offTo = y;
      c.yard = y !== 0;
    }
    // an edge too short to wait on (between two close junctions) is crossed in one go: its end is part of
    // the junction just entered, so only a leader or the room beyond can stop the car there. (Where no streams
    // cross at its start, a yard entry or a bend, it is the approach itself: the car gives way at its end)
    if (cur.de !== prevDe && !cur.onConn) {
      c.fromDe = prevDe;
      const sig = this.signals;
      const box = (sig && (sig.controls(cur.de) || sig.inner(cur.de))) || occ.boxNode(g.startNode(cur.de));
      if (box && this._short(cur.de, c.L) && c.waitIn !== cur.de && (!this._red(cur.de) || this._clearsLight(c, cur.de))) c.commitDe = cur.de;
      c.waitIn = -1;
      if (c.thruN > 0 && cur.next < 0 && g.endNode(cur.de) === g.startNode(c.thru[0])) {
        cur.setNext(c.thru[0]);
        for (let i = 1; i < c.thruN; i++) c.thru[i - 1] = c.thru[i];
        c.thruN--;
        c.known = 0;
        this._planLane(c);
      } else c.thruN = 0;
      c.next2 = c.thruN > 0 ? c.thru[0] : -1;
      this.roles.enter(c);
    }
    cur.report(occ, c.id, c.v);
    if (!cur.onConn && c.commitDe >= 0 && c.commitDe !== cur.de) c.commitDe = -1;
    this._pose(c, ds, dt);
    if (ds > 0) noteHeading(c, ds);
    // steering from the change of heading per metre
    if (ds > 1e-3) {
      let dy = c.yaw - prevYaw;
      if (dy > Math.PI) dy -= 2 * Math.PI;
      else if (dy < -Math.PI) dy += 2 * Math.PI;
      const target = Math.max(-0.6, Math.min(0.6, -Math.atan((c.wb * dy) / ds)));
      c.steer += (target - c.steer) * Math.min(1, dt * 6);
    }
    // a motorcycle leans into the bend; standing, it rests on its rider's left foot
    if (c.bike) {
      const lean = c.v < 0.4 ? 0.05 : Math.max(-0.6, Math.min(0.6, -Math.atan((c.v * c.v * Math.tan(c.steer)) / (c.wb * 9.81))));
      c.lean += (lean - c.lean) * Math.min(1, dt * 4);
    }
    c.spin = (c.spin + ds / c.rw) % (Math.PI * 2);
    // lights
    let L = this.lowBeams ? L_LOW : 0;
    if (c.acc < -0.8 || c.v < 0.25) L |= L_BRAKE;
    let ind = 0;
    if (cur.shift !== 0) ind = cur.shift < 0 ? 1 : -1;
    else if (c.turnSign !== 0 && (cur.onConn || (cur.next >= 0 && cur.toEnd() < 35))) ind = c.turnSign;
    if (ind > 0) L |= L_RIGHT;
    else if (ind < 0) L |= L_LEFT;
    if (c.look.beacon) L |= L_BEACON;
    if (c.halt > 0) L = (L & ~L_BRAKE) | L_LEFT | L_RIGHT;
    else if (c.role === ROLE.WASH && c.v > 1) L |= L_SPRAY;
    if ((c.look.livery === 1 || c.look.livery === 2 || c.look.livery === 3) && c.seed < 0.45) L |= L_TAXI;
    c.lights = L;
    if (!cur.onConn && cur.next < 0 && c.turnSign !== 0 && cur.toEnd() > 40) c.turnSign = 0;
  }

  /** A step of a car that backs up to let another one by, or stands after that until it has passed (back.js). */
  _driveBack(c, dt) {
    const cur = c.cur;
    const v0 = c.v;
    let ds = this.backUp.drive(c, dt);
    c.acc = dt > 0 ? -Math.abs(c.v - v0) / dt : 0;
    c.why = WHY.GEO;
    c.blockedBy = c.backBig ? -1 : c.backFor;
    c.stall += dt;
    if (ds > 0) {
      const on = cur.de;
      const nx = cur.next;
      ds = cur.retreat(ds);
      c.odo -= ds;
      // back over the curve onto this piece: the way on begins with it again
      if (cur.onConn && cur.next === on) {
        if (nx >= 0) {
          const n = Math.min(c.thruN, c.thru.length - 1);
          for (let i = n; i > 0; i--) c.thru[i] = c.thru[i - 1];
          c.thru[0] = nx;
          c.thruN = n + 1;
        } else c.thruN = 0;
        c.next2 = c.thruN > 0 ? c.thru[0] : -1;
        c.commitDe = -1;
        c.fromDe = -1;
      }
      // behind the line again: it has not passed it
      if (!cur.onConn && c.commitDe === cur.de) c.commitDe = -1;
      cur.sample(_S);
      // the headings it came with, so that the body covers what it covered before
      const k = c.odo / TRAIL_STEP;
      const i0 = Math.max(0, Math.floor(k));
      const f = k - i0;
      const a = (i0 % TRAIL_N) * 2;
      const b = ((i0 + 1) % TRAIL_N) * 2;
      let hx = c.trail[a] + (c.trail[b] - c.trail[a]) * f;
      let hz = c.trail[a + 1] + (c.trail[b + 1] - c.trail[a + 1]) * f;
      const l = Math.hypot(hx, hz) || 1;
      hx /= l;
      hz /= l;
      c.rx = _S.x - hx * c.dRA;
      c.rz = _S.z - hz * c.dRA;
      this._pose(c, 0, dt);
      c.spin = (c.spin - ds / c.rw) % (Math.PI * 2);
    }
    const v = c.v;
    cur.report(this.occ, c.id, 0);
    c.lights = (this.lowBeams ? L_LOW : 0) | (v < 0.1 ? L_BRAKE : 0) | (c.turnSign > 0 ? L_RIGHT : c.turnSign < 0 ? L_LEFT : 0) | (c.look.beacon ? L_BEACON : 0);
  }

  /** Body pose from the cursor: front bumper on the lane line, rear axle trailing. */
  _pose(c, ds, dt) {
    const cur = c.cur;
    cur.sample(_S);
    c.fx = _S.x;
    c.fy = _S.y;
    c.fz = _S.z;
    let dx = c.fx - c.rx;
    let dz = c.fz - c.rz;
    let d = Math.sqrt(dx * dx + dz * dz);
    if (d < 1e-3) {
      dx = _S.hx;
      dz = _S.hz;
      d = 1;
    }
    const hx = dx / d;
    const hz = dz / d;
    c.rx = c.fx - hx * c.dRA;
    c.rz = c.fz - hz * c.dRA;
    c.hx = _S.hx;
    c.hz = _S.hz;
    const L2 = c.L / 2;
    c.x = c.fx - hx * L2;
    c.z = c.fz - hz * L2;
    const slope = _S.slope || 0;
    c.y = c.fy - slope * L2;
    c.pitch = Math.atan(slope);
    c.yaw = Math.atan2(-hx, -hz);
    c.bx = hx;
    c.bz = hz;
    const e = cur.onConn ? cur.next >> 1 : cur.de >> 1;
    c.tunnel = (this.g.edgeFlags[e] & EDGE.TUNNEL) !== 0;
  }

  /* ----------------------------------------------------------------------------------------------- step */

  /**
   * Advance the simulation.
   * @param {number} dt seconds (clamped to 0.1)
   */
  step(dt) {
    if (!(dt > 0)) return;
    if (dt > 0.1) dt = 0.1;
    this.time += dt;
    if (this.g.edgeCount === 0) return;
    this._occBudget = OCC_PER_STEP;
    // somebody on a call now and then (rarely at night; never two at once)
    if (this.urgent && !this._urgentDue) {
      this._urgentT -= dt * (this.hour >= 6 && this.hour < 23.5 ? 1 : 0.33) * Math.min(1, this.density);
      if (this._urgentT <= 0) this._urgentDue = true;
    }
    // the area and the target, a few times a second
    this._clockT -= dt;
    const moved = Math.hypot(this.cx - this._areaX, this.cz - this._areaZ);
    // how fast the player moves (a jump is an arrival, not a speed)
    const hop = Math.hypot(this.cx - this._moveX, this.cz - this._moveZ);
    this._moveX = this.cx;
    this._moveZ = this.cz;
    if (hop < 60) this._moveV += (hop / dt - this._moveV) * Math.min(1, dt * 3);
    if (this._moveV > FAST_V || hop >= 60) this._fastT = 2;
    else if (this._fastT > 0) this._fastT -= dt;
    if (moved > 30 || this._areaR !== this.radius || this._clockT <= 0 || this._initial) {
      const refresh = moved > 30 || this._areaR !== this.radius || this._initial;
      if (refresh) this._refreshArea();
      this._updateTarget();
      this._clockT = 0.5;
      // flying fast: the stretches that have just come near get their cars at once
      if (refresh && !this._initial && this._fastT > 0 && this.feed) this._fillNear(this.density, true);
    }
    if (this._initial) {
      // a fresh area: drop what is far away and what stands near the player, put the cars of the stretches near
      // the player on their lanes (queues at the red lights), fill the rest at random
      for (let i = this.cars.length - 1; i >= 0; i--) {
        const c = this.cars[i];
        const d = Math.hypot(c.x - this.cx, c.z - this.cz);
        if (d > this.effRadius * 1.2 || d < NEAR_R + 30) this._remove(i);
      }
      this._fillNear(this.density);
      this._fillQueues();
      this._skipNear = true;
      let tries = 0;
      while (this.cars.length < this.target && tries < this.target * 6) {
        tries++;
        this._spawnOne(true);
      }
      this._skipNear = false;
      this._initial = false;
      this._arrive = false;
      this._census(0.05);
    }
    this.roles.step(dt);
    this._hashCars();
    this._gatherBig();
    this._gatherWalkers();
    for (let i = 0; i < this.cars.length; i++) this._drive(this.cars[i], dt);
    // despawn: far away, leaving the city, stuck; never in sight
    let stuck = 0;
    let maxWait = 0;
    let held = 0;
    const R = this.effRadius;
    const excess = this.cars.length - Math.round(this.target * 1.08 + 2);
    let toDrop = excess > 0 ? Math.min(excess, 2) : 0;
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const c = this.cars[i];
      const d = Math.sqrt((c.x - this.cx) * (c.x - this.cx) + (c.z - this.cz) * (c.z - this.cz));
      if (c.wait > maxWait) maxWait = c.wait;
      if (c.wait > STUCK_S) stuck++;
      if (c.held > 0) held++;
      const seen = this.isVisible ? this.isVisible(c.x, c.y, c.z) : false;
      c.seen = seen && !c.tunnel;
      // out of sight, a car locked against another one is taken away instead of driving through it
      const gone = d > R * 1.25 + 30 || (c.leaving && c.cur.toEnd() < 3) || c.wait > STUCK_S || (c.held > 20 && c.wait > 20) || c.geoWait > GEO_GIVE_UP;
      const drop = !gone && toDrop > 0 && d > R * 0.7 && c.role === ROLE.NONE;
      if (!gone && !drop) continue;
      // in the view cone it may still go where a house hides it
      if (c.seen && !this._hidden(c.x, c.y, c.z, c.bx, c.bz, c.L)) continue;
      this._remove(i);
      if (drop) toDrop--;
    }
    this.stats.stuck = stuck;
    this.stats.maxWait = maxWait;
    this.stats.held = held;
    // a block that holds too many cars loses one out of sight (it comes back where cars lack)
    this._swapT -= dt;
    if (this.spread && this._swapT <= 0 && this._surTotal > 0) {
      this._swapT = SWAP_T;
      this._swapOut();
    }
    // spawn towards the target, a few per frame, out of sight
    let n = Math.min(4, this.target - this.cars.length);
    for (let k = 0; k < n * 3 && n > 0; k++) {
      if (this._spawnOne(false)) n--;
      else this.stats.failedSpawns++;
    }
    if (this.draw !== null && this.draw.any && (this._joinT = (this._joinT || 0) - dt) <= 0) {
      this._joinT = JOIN_T;
      if (this.cars.length < this.capacity) this._joinQueues();
    }
    // feed the stretches near the player that lack cars (a few a second, up to a little over the target: the
    // excess rule above then takes unseen cars away far from the player)
    // at the cap (`capacity`, the target of a shrunk circle) a fed car takes the place of the farthest unseen one
    this._feedT -= dt;
    const full = this.cars.length >= this.capacity;
    if (this.feed && this._feedT <= 0 && this._defTotal > 0 && (full || this.cars.length < Math.round(this.target * 1.15) + 3)) {
      this._feedT = 0.12;
      if (this._feed()) {
        this.stats.fed++;
        const c = this.cars[this.cars.length - 1];
        c.fed = true;
        c.fedT = this.time;
        // count it at once, so that the near stretches are not overfed before the next count
        this._netMissing -= 1;
        if (this._netMissing < 1) this._defTotal = 0;
        if (this.cars.length > this.capacity) this._dropFarthest(c);
      }
    }
  }

  /** Take away the unseen car farthest from the player beyond the near stretches (not `keep`). */
  _dropFarthest(keep) {
    let best = -1;
    let bestD = NEAR_R + 40;
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (c === keep || c.seen || c.role !== ROLE.NONE) continue;
      const d = Math.hypot(c.x - this.cx, c.z - this.cz);
      if (d > bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best >= 0) {
      this._remove(best);
      this.stats.swapped++;
    } else {
      // nobody to swap with: the fed car goes again
      this._remove(this.cars.indexOf(keep));
    }
  }

  /** Remove everything and free the movers. */
  dispose() {
    this.clear();
  }
}

/**
 * Do two cars' footprints overlap? Oriented rectangles (centre, heading, length, width), shrunk by `margin`.
 * For tests and the debug counters.
 */
export function carsOverlap(a, b, margin = 0.1) {
  const ax = a.bx;
  const az = a.bz;
  const bx = b.bx;
  const bz = b.bz;
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const ha = [a.L / 2 - margin, a.W / 2 - margin];
  const hb = [b.L / 2 - margin, b.W / 2 - margin];
  // axes: a forward, a right, b forward, b right
  const axes = [ax, az, -az, ax, bx, bz, -bz, bx];
  for (let k = 0; k < 8; k += 2) {
    const ux = axes[k];
    const uz = axes[k + 1];
    const ra = ha[0] * Math.abs(ax * ux + az * uz) + ha[1] * Math.abs(-az * ux + ax * uz);
    const rb = hb[0] * Math.abs(bx * ux + bz * uz) + hb[1] * Math.abs(-bz * ux + bx * uz);
    if (Math.abs(dx * ux + dz * uz) > ra + rb) return false;
  }
  return true;
}

/**
 * Why a car stands (debugging): the light, the junction, the leader, the player.
 * @param {TrafficSim} sim @param {TrafficCar} c @returns {string}
 */
export function explainCar(sim, c) {
  const g = sim.g;
  const cur = c.cur;
  const parts = [`#${c.serial} de=${cur.de} lane=${cur.lane}/${g.deLanes[cur.de]} s=${cur.s.toFixed(1)} toEnd=${cur.toEnd().toFixed(1)} toStop=${cur.toStop().toFixed(1)} next=${cur.next} nl=${cur.nextLane} conn=${cur.onConn} v=${c.v.toFixed(2)} wait=${c.wait.toFixed(0)} want=${c.wantLane} leaving=${c.leaving} commit=${c.commitDe} held=${c.held.toFixed(0)}`];
  if (sim.signals) parts.push(`light=${sim.signals.vehicle(cur.de)}`);
  if (cur.leader(sim.occ, c.id, 60, _lead)) {
    const o = sim._byId[_lead.id];
    parts.push(`leader=${_lead.id}${o ? '#' + o.serial : ''} kind=${_lead.kind} gap=${_lead.gap.toFixed(1)} lv=${_lead.speed.toFixed(1)}`);
  }
  if (!cur.onConn && cur.next >= 0) {
    const blocked = sim.occ.junctionBlocked(c.id, cur.de, cur.next, 1, _block);
    if (blocked) {
      const o = sim._byId[_block.id];
      parts.push(`junction by ${_block.id}${o ? '#' + o.serial + ' de=' + o.cur.de + ' next=' + o.cur.next + ' wait=' + o.wait.toFixed(0) : ''} reason=${_block.reason}`);
    }
    parts.push(`peds=${sim.occ.pedsCrossing(cur.de, cur.next)}`);
    if (sim.occ.leader(cur.next, cur.nextLane, -1e6, c.id, _info)) parts.push(`room rear=${(_info.gap - 1e6).toFixed(1)} ls=${g.laneStart(cur.next).toFixed(1)} v=${_info.speed.toFixed(1)}`);
    parts.push(`merge=${sim._mergeYield(c)} deg=${g.degree(g.endNode(cur.de))}`);
  }
  return parts.join(' ');
}

/**
 * How deep two cars' footprints overlap: the smallest push, metres, that would separate them (0 when apart).
 */
export function overlapDepth(a, b) {
  const ax = a.bx;
  const az = a.bz;
  const bx = b.bx;
  const bz = b.bz;
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  let best = Infinity;
  for (let k = 0; k < 4; k++) {
    const ux = k === 0 ? ax : k === 1 ? -az : k === 2 ? bx : -bz;
    const uz = k === 0 ? az : k === 1 ? ax : k === 2 ? bz : bx;
    const ra = (a.L / 2) * Math.abs(ax * ux + az * uz) + (a.W / 2) * Math.abs(-az * ux + ax * uz);
    const rb = (b.L / 2) * Math.abs(bx * ux + bz * uz) + (b.W / 2) * Math.abs(-bz * ux + bx * uz);
    const o = ra + rb - Math.abs(dx * ux + dz * uz);
    if (o <= 0) return 0;
    if (o < best) best = o;
  }
  return best;
}
