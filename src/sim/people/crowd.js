/**
 * The crowd: people who walk the pavements of `ctx.world.nav.walk`, stand, sit and wait, spawned and removed
 * out of sight so that nobody ever appears or vanishes in view (docs/style/life.md 6.1-6.5, README rule 25).
 *
 * - **How many**: every walk lane near the player expects `demand.density(zone) x length / 100` people (zone from
 *   its street, the street it runs beside, the square or park it lies in; Nevsky's sunny side x 1.3, metro
 *   entrances x 2.5, a per-street lump factor), times the density setting, which is raised by up to 45 %
 *   (never above life) within ~80 m of the player. New people are put on the lanes that miss the most, at a point
 *   the camera cannot see (behind the player, round a corner, beyond the draw distance), or come out of a door,
 *   an arch or the metro; surplus people are taken away where nobody looks.
 * - **How they walk**: a `WalkCursor` each; keep right at a personal distance from the line; slow behind slower
 *   people or overtake on the left; sidestep oncoming people to the right; stop rather than walk through anyone
 *   (the player included). Lateral moves are rate-limited, so nothing jitters. Cars parked on the walking line
 *   (a parking lane inside the pavement's band, yards, lanes shared with cars) are passed at the side through
 *   `ctx.world.traffic.parkedAt` when the traffic system is there (`_cars`).
 * - **Crossings**: stop at the kerb, register as waiting (`occupancy.crossWait`, cars stop at zebras), cross on
 *   the pedestrian green (90 % comply on the main streets, 60 % on quiet ones when the road is empty, and only over
 *   a carriageway of two lanes or so: nobody runs the red over Liteyny or Nevsky), at zebras and on quiet streets
 *   when `occupancy.crossingClear` for as long as crossing takes; `crossEnter` / `crossLeave` on the carriageway.
 * - **Groups**: pairs and threes abreast, families with children, students, guided groups behind a guide with a
 *   flag, police pairs; followers copy the leader's turns and keep their slot.
 * - **Stops**: shop windows (3-8 s), tourists' photographs towards the nearest landmark, phone checks; people
 *   waiting at public-transport stops; bench sitters on the seats `ctx.world.props.benches` draws (their place,
 *   facing and height); people standing on the
 *   squares; the costumed pairs of Palace Square and the other sights.
 *
 * Nothing allocates per frame. The crowd works without three.js objects except the camera frustum, so it runs
 * in node for the tests (`ctx.camera` may be absent: then nothing counts as visible).
 */
import { Frustum, Matrix4, Sphere } from 'three';
import { Rng, seedFrom, hashFloat } from '../../core/rng.js';
import { WalkCursor, EV_JUNCTION, EV_JOINED, EV_HELD } from '../nav/cursor.js';
import { wdEdge, wdSide, walkLane, createWalkStep } from '../nav/walk.js';
import { EDGE, DE, CROSS, WALK } from '../nav/const.js';
import { clearOfLanes } from '../nav/pavement.js';
import { STRIDE, LAYOUT, KIND, ARM, makeLook, createLookInfo, strideOf } from './look.js';
import { Steps } from './gait.js';
import { ACT } from './rig.js';
import { FEAT, REGION } from './model.js';
import { Demand, ZONE, streetZone, sideFactor, metroFactor } from './demand.js';
import { theCity } from '../../cities/index.js';
import { PLACE, BLOCK, createPlaceHit } from './places.js';
import { sitesOf } from './sites.js';
import { Scenes, GHOST_MAX } from './scenes.js';
import { ROLE, applyRole, roleKind, roleFemale, wearTop } from './roles.js';
import { Dogs, dogShare, WHY_DOG } from './dogs.js';
import { cityDraw, drawClosed, drawOpening } from '../../world/bridges/schedule.js';

/**
 * The lifting parts of the drawbridges as boxes along their axis. The barriers stand `SPAN_GATE` metres before
 * each end (nav/draw.js `GATE_AHEAD`, the bridge models' `BARRIER_AHEAD`): nobody on foot passes them while the
 * span is shut (5 min before the leaves rise until they are down, life.md 10.4).
 */
const SPAN_GATE = 14;
const spanBoxes = () => cityDraw().spans.map((s) => {
  const len = Math.hypot(s.x1 - s.x0, s.z1 - s.z0) || 1;
  return { name: s.name, x0: s.x0, z0: s.z0, ux: (s.x1 - s.x0) / len, uz: (s.z1 - s.z0) / len, len, hw: s.hw, mx: (s.x0 + s.x1) * 0.5, mz: (s.z0 + s.z1) * 0.5 };
});

/** Agent modes. */
export const MODE = Object.freeze({ FREE: 0, WALK: 1, STAND: 2, SIT: 3, IDLE: 4, JOIN: 5, LEAVE: 6 });
/** Why someone stands. */
export const WHY = { NONE: 0, WINDOW: 1, PHOTO: 2, PHONE: 3, TALK: 4, GUIDE: 5, STOP: 6, SQUARE: 7, COSTUME: 8, SWEEP: 9, LEAFLET: 10, SMOKE: 11, RAIL: 12, SCENE: 13, DOG: WHY_DOG };
/** Ground underfoot by zone, for the footsteps (the names of the audio library's surfaces). */
const STEP_SURFACE = [];
STEP_SURFACE[ZONE.N1] = STEP_SURFACE[ZONE.N2] = STEP_SURFACE[ZONE.N3] = STEP_SURFACE[ZONE.A] = 'granite';
STEP_SURFACE[ZONE.P] = STEP_SURFACE[ZONE.P2] = STEP_SURFACE[ZONE.PEDESTRIAN] = STEP_SURFACE[ZONE.NEVA] = STEP_SURFACE[ZONE.GRIB] = 'granite';
STEP_SURFACE[ZONE.SQUARE] = 'setts';
STEP_SURFACE[ZONE.GARDEN] = 'gravel';
/** Most people leaning on the railings and parapets of the embankments at once. */
const RAIL_MAX = 90;

const L = LAYOUT;
const CELL = 3;
/** How far beside a footway the free ground is looked for, metres. */
const ROOM_MAX = 5.6;
/** How far from the middle of a one-way road the other road of a divided street is looked for, metres. */
const MEDIAN_REACH = 14;
/** A short piece of a street's pavement with a mapped footway this near along all of it is that footway once more, metres. */
const TWIN_REACH = 3.2;
const TWIN_LENGTH = 40;
const _twins = new Int32Array(48);
const _tramHit = { edge: -1, dist: 0, s: 0, x: 0, z: 0 };
/** A yard's drive this much emptier than the way one is on is not turned into by chance alone. */
const QUIET_TURN = 0.2;
/**
 * Most walkers per metre of a pavement whose band is `band` metres wide, both ways together. In a passage two streams
 * step round each other (0.16 a square metre, more is a queue); on a pavement one can overtake: 0.27, about where
 * people begin to walk at the pace of the others.
 */
export const paveMost = (band) => (band + 1) * (0.16 + 0.11 * Math.max(0, Math.min(1, (band - 1.2) / 1.6)));
/** Mean air temperature of the months (life.md 9.5), when nobody tells the weather. */
const MONTH_TEMP = [-5.5, -5.8, -1.3, 5.1, 11.6, 16, 19, 17.2, 11.6, 5.6, 0.1, -3.4];
/** Beyond this distance (squared) from the player people are simulated every other frame. */
const FAR2 = 80 * 80;
/** The furthest sidestep off a step's curve, metres. */
const NUDGE = 0.7;
const SCAN_BLOCKED = 0;
const SCAN_FREE = 1;
const SCAN_OFFROAD = 2;
const isBlocked = (b) => b === BLOCK.ROADWAY || b === BLOCK.BUILDING || b === BLOCK.WATER || b === BLOCK.LAWN;
const NONE = -1;
const DEG = Math.PI / 180;
/** The share of the real crowd is raised by this factor close to the player (capped at 1, life). */
const NEAR_BOOST = 1.45;
/** Benches are filled within this distance of the player (m). */
const BENCH_R = 120;
const _seats = [];

/**
 * People per 1 000 m² of a square at the peak (life.md 6.2): by its name or by the landmark standing on it (its outline often
 * has no name), as the city module says (key `people`), 3 on any other.
 */
/**
 * Paved ground the walk data has no square for (city module `people.squaresMore`: `{name, ring}`, planar e, n): into the squares of the walk
 * net, once. Without gates: nobody is routed across them, people stand and stroll there.
 */
function addSquares(walk, more) {
  if (!walk || !more || walk.squaresMore) return;
  walk.squaresMore = true;
  for (const m of more) {
    const ring = new Float32Array(m.ring.length * 2);
    const bbox = [Infinity, Infinity, -Infinity, -Infinity];
    let area = 0;
    for (let k = 0; k < m.ring.length; k++) {
      const x = m.ring[k][0];
      const z = -m.ring[k][1];
      const q = m.ring[(k + 1) % m.ring.length];
      area += x * -q[1] - q[0] * z;
      ring[k * 2] = x;
      ring[k * 2 + 1] = z;
      if (x < bbox[0]) bbox[0] = x;
      if (z < bbox[1]) bbox[1] = z;
      if (x > bbox[2]) bbox[2] = x;
      if (z > bbox[3]) bbox[3] = z;
    }
    walk.squares.push({ name: m.name, rings: [ring], bbox, area: Math.abs(area) / 2, gates: new Int32Array(0), more: true });
  }
}

const squarePeak = (name, lm) => {
  const { squares, squareLandmarks } = theCity().people;
  return squares[name] || (lm && squareLandmarks[lm.id]) || 3;
};

/** Length of (a, b). Math.hypot is not inlined by V8 and boxes its result: an allocation per call in a hot loop. */
const hyp = (a, b) => Math.sqrt(a * a + b * b);
const _sample = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
const _range = { lo: 0, hi: 0 };
const _near = new Int32Array(256);
const _hit = { edge: -1, s: 0, dist: Infinity, x: 0, z: 0, side: 0, hx: 1, hz: 0 };
const _whit = { wd: -1, s: 0, dist: Infinity, lateral: 0 };
const _phit = createPlaceHit();
const _dogAt = { x: 0, z: 0 };
/** The share of the guided groups that are school classes in school hours (life.md 6.5; estimate). */
const SCHOOL_SHARE = 0.45;
/** Vests and hats of a class: lime, orange, yellow, red, sky blue. */
const SCHOOL_COLOURS = [0xc8e62e, 0xf58a1f, 0xf2d21e, 0xe23a2e, 0x3aa0e0];
/** Arm codes sit in two nibbles (right, left): the factors of the hand towards the partner on the right, the left. */
const SCHOOL_HAND = [1, 16];
/** roles.js `ROLE.DOG_WALKER` (the crowd knows this one role: its dog decides where it halts). */
const ROLE_DOG_WALKER = 4;
const _pt = { x: 0, z: 0 };
const _opts = { cx: 0, cz: 0, radius: 250, crossing: 1 };
const _xs = createWalkStep();
const _optWd = new Int32Array(32);
const _optKind = new Uint8Array(32);
/** Parked cars: a car within `CAR_PAD` of the walking line is passed `CAR_CLEAR` from its side (body centre). */
const CAR_PAD = 0.35;
const CAR_CLEAR = 0.45;
const CAR_HOLD = 0.8;
/** A walker may leave its lane's band by this much to pass a parked car where the ground is free. */
const CAR_EXT = 0.9;
const _car = { x: 0, z: 0, fx: 0, fz: 1, hl: 0, hw: 0, px: 0, pz: 0, live: false };
/** On a crossing: how far off their line people go round the bumper of a car that stands on it, and how long they
 * wait for one they cannot get round (then they squeeze past). */
const STEP_ROUND = 3.4;
const CAR_PATIENCE = 9;
/** Walking along a lane, people step aside for what comes no faster than this, m/s. */
const CREEP_V = 4;
/** The player's personal space: nobody stands or walks closer than this (m); nobody appears closer than SPAWN_CLEAR. */
const PLAYER_SPACE = 0.72;
/** ... and an open umbrella keeps its canopy (about 0.5 m round the hand) out of the player's face. */
const UMB_SPACE = 0.36;
const SPAWN_CLEAR2 = 2.5 * 2.5;
/** Nobody stops to look or photograph within this of the player (squared, m²). */
const STOP_CLEAR2 = 3.2 * 3.2;
/** Nobody is put on a fixed spot (a bench, a stop, a place in a scene) within this of the player (squared, m²). */
const FIXED_CLEAR2 = 3 * 3;
/** ... but those at work (a player of a quartet, a vendor) are not left out of their scene unless he stands on them. */
const HOLD_CLEAR2 = 1.6 * 1.6;

function reseed(r, seed) {
  r.seed = seed >>> 0;
  r._a = r.seed;
  r._spare = null;
  return r;
}

export class Crowd {
  /**
   * @param {Object} ctx engine context: `world.nav` (required), `settings`, `env`, `camera`, `player`, `events`,
   *   `world.weather`, `world.ground`, `audio`, `city` (all optional but nav)
   * @param {import('./places.js').Places} places
   * @param {{capacity?: number}} [opts]
   */
  constructor(ctx, places, opts = {}) {
    this.ctx = ctx;
    this.places = places;
    const cap = opts.capacity || 2000;
    this.cap = cap;
    this.demand = new Demand();
    this.rng = new Rng(seedFrom('pedestrians', (ctx.city && ctx.city.id) || 'city'));
    this._lookRng = new Rng(1);
    this._info = createLookInfo();
    // agent state (structure of arrays)
    // (the arrays the neighbour grid reads have room for the obstacles of the scenes behind the agents:
    // stalls, tables, easels, which the walkers avoid like someone standing: `_setGhosts`)
    const capG = cap + GHOST_MAX;
    this.mode = new Uint8Array(capG);
    this.kind = new Uint8Array(cap);
    this.gen = new Uint32Array(cap);
    this.x = new Float32Array(capG);
    this.y = new Float32Array(cap);
    this.z = new Float32Array(capG);
    this.hx = new Float32Array(capG);
    this.hz = new Float32Array(capG).fill(-1);
    this.yaw = new Float32Array(cap);
    this.v = new Float32Array(capG);
    this.vPref = new Float32Array(cap);
    this.vCap = new Float32Array(cap);
    this.phase = new Float32Array(cap);
    /** Where the feet of those near the camera stand (gait.js): planted in the world, so that nothing slides when the pace or the way changes. */
    this.steps = new Steps(cap);
    // (a foot comes down on the ground that is there: the kerb, the hump of a bridge, a step; never a leap of more than a step's height)
    this.steps.groundAt = (x, z, y) => {
      const g = this._heightAt(x, z);
      return g > y + 0.25 || g < y - 0.25 ? y : g;
    };
    /** The stride factor of the weather: short careful steps on ice and slush (life.md 6.3); the shader's `uPedStep`. */
    this.stepK = 1;
    this.sit = new Float32Array(cap);
    this.baseLat = new Float32Array(cap);
    this.shift = new Float32Array(cap);
    this.timer = new Float32Array(cap);
    this.think = new Float32Array(cap);
    this.walked = new Float32Array(cap);
    this.nextStop = new Float32Array(cap);
    this.lane = new Int32Array(cap).fill(NONE);
    this.leader = new Int32Array(capG).fill(NONE);
    this.leaderGen = new Uint32Array(cap);
    /** The pose of the body and the act of the hands (rig.js `ACT`): overrides the sitting channel when set. */
    this.act = new Float32Array(cap);
    /** Placed by a scene: not pushed about by the people round it. */
    this.pin = new Uint8Array(cap);
    /** `ROLE.*` of a figure of a scene (roles.js), 0 otherwise. */
    this.role = new Uint8Array(cap);
    this.nGhost = 0;
    this.back = new Float32Array(cap);
    this.side = new Float32Array(cap);
    /** The half width between the outer columns of the group a guide leads (0: nobody behind in columns). */
    this.gHalf = new Float32Array(cap);
    this.umb = new Float32Array(cap).fill(-1);
    this.armsWalk = new Uint8Array(cap);
    this.arms = new Uint8Array(cap);
    this.head = new Float32Array(cap);
    this.headT = new Float32Array(cap);
    // what catches a walker's eye for a moment (a sight, a shop window): a point, and whether there is one
    this.lookX = new Float32Array(cap);
    this.lookZ = new Float32Array(cap);
    this.lookK = new Uint8Array(cap);
    this.why = new Uint8Array(cap);
    this.tx = new Float32Array(cap);
    this.tz = new Float32Array(cap);
    this.tyaw = new Float32Array(cap);
    this.joinWd = new Int32Array(cap).fill(NONE);
    this.joinS = new Float32Array(cap);
    this.key1 = new Int32Array(cap).fill(NONE);
    this.key2 = new Int32Array(cap).fill(NONE);
    this.waitKey = new Int32Array(cap).fill(NONE);
    this.go = new Uint8Array(cap);
    this.jay = new Float32Array(cap);
    this.seatTile = new Array(cap).fill(null);
    this.seat = new Int32Array(cap).fill(NONE);
    this.fixedId = new Int32Array(cap).fill(NONE);
    this.blocked = new Float32Array(cap);
    /** Held up nose to nose by someone coming the other way (set by `_avoid`). */
    this.headOn = new Uint8Array(cap);
    /** Seconds left of squeezing past someone on a narrow path (onto its edges). */
    this.squeezeT = new Float32Array(cap);
    /** How far the hindmost follower is behind their place, metres (written by the followers, read by the leader). */
    this.lag = new Float32Array(cap);
    /** The draw spans of the city, and those near the player whose barriers are down now. */
    this._spanBoxes = spanBoxes();
    this._shut = [];
    /** Held up by the player standing in the way (set by `_avoid`). */
    this.byPlayer = new Uint8Array(cap);
    this._prevWd = new Int32Array(cap).fill(NONE);
    /** A mapped crossing ahead: the lane after the crossing footway (`plan`) chosen when it was approved. */
    this.plan = new Int32Array(cap).fill(NONE);
    this.planFrom = new Int32Array(cap).fill(NONE);
    /** Room beside: lateral bounds left free by the people walking level with this one. */
    this.sideLo = new Float32Array(cap).fill(-9);
    this.sideHi = new Float32Array(cap).fill(9);
    /** Sidestep on a step (a corner or a crossing), metres right of its curve; tapered to 0 at both ends. */
    this.nudge = new Float32Array(cap);
    /** A follower held up beside its leader falls into file for this many seconds. */
    this.file = new Float32Array(cap);
    /** Parked cars beside the line: seconds left of looking closely (`carNear`), of keeping to the lateral
     * `carLat` that passes the car ahead (`carHold`), and whether to slow down while stepping aside. */
    this.carNear = new Float32Array(cap);
    this.carHold = new Float32Array(cap);
    this.carLat = new Float32Array(cap);
    this.carSlow = new Uint8Array(cap);
    /** Seconds spent waiting before a vehicle that stands in the way with no way round it (`carSlow` = 2). */
    this.carWait = new Float32Array(cap);
    /** For the stats and the tests: parked-car probes made and lines changed because of a parked car. */
    this.carProbes = 0;
    this.carSteps = 0;
    this.serial = 0;
    /** Instance records (static look + dynamic pose), `STRIDE` floats per agent. */
    this.rec = new Float32Array(cap * STRIDE);
    this.cursors = [];
    // free list
    this.free = new Int32Array(cap);
    this.nFree = cap;
    for (let i = 0; i < cap; i++) this.free[i] = cap - 1 - i;
    this.count = 0;
    // neighbour grid
    this._gx0 = 0;
    this._gz0 = 0;
    this._gn = 0;
    this._head = new Int32Array(1);
    this._next = new Int32Array(capG);
    // lanes near the player
    this.laneId = new Int32Array(8192);
    this.laneExp = new Float32Array(8192);
    this.laneCnt = new Float32Array(8192);
    this.laneZone = new Uint8Array(8192);
    this.nLanes = 0;
    this._laneOf = null;
    this._edgeBuf = new Int32Array(8192);
    this._cum = new Float32Array(8192);
    this._mix = new Float32Array(16);
    this.edgeZone = null;
    this.edgeSideK = null;
    this.expected = 0;
    this.expectedFixed = 0;
    this.cx = 0;
    this.cz = 0;
    this._rebuildAt = -1;
    this._clockAt = -1;
    this._time = 0;
    this._frame = 0;
    this._placesVersion = -1;
    this._fresh = true;
    // fixed spots (stops, benches, squares, costumed pairs): key -> agent
    this.fixed = new Map();
    this._fixedList = [];
    this._fixedN = 0;
    /** Seconds left in which fixed places may be filled in view (after a jump). */
    this._settle = 0;
    /** Wanted spots that still wait for somebody (filled out of sight). */
    this._fixedOpen = 0;
    /** Lane id -> spots by the water along it ([x, z, yaw] each, NaN where none), or null. */
    this._railCache = new Map();
    // camera
    this._frustum = new Frustum();
    this._m = new Matrix4();
    this._inv = new Matrix4();
    this._sphere = new Sphere();
    this._hasCam = false;
    this.camX = 0;
    this.camY = 0;
    this.camZ = 0;
    this.drawDist = 250;
    this.radius = 270;
    this.density = 0.6;
    this.maxAgents = 700;
    this.weather = { temp: 15, rain: 0, snow: 0, sun: 0.5, school: true };
    /** Grows by one each time everybody was replaced because the season leapt (`_leap`). */
    this.seasonLeaps = 0;
    this._dressT = NaN;
    this._lastT = NaN;
    this.benches = !!(ctx.world && ctx.world.props);
    // player
    this.px = 0;
    this.pz = 0;
    this.pv = 0;
    this._hasPlayer = false;
    // numbers
    this.spawned = 0;
    this.removed = 0;
    /** Crossings started, by `CROSS.*` kind, and those started on a red man. */
    this.crossed = [0, 0, 0, 0];
    this.crossedOnRed = 0;
    /** Decisions at signalled kerbs: [on the green man, on red]. */
    this.decided = [0, 0];
    this.statsN = { walk: 0, stand: 0, sit: 0, idle: 0, cross: 0, wait: 0, groups: 0, classes: 0 };
    // sound
    this._murmur = null;
    this._murmurLevel = 0;
    this._stepBudget = 0;
    this._soundFailed = false;
    this._capC = 0;
    /** Where the murmur sounds: the listener (one object, updated in place). */
    this._ear = { x: 0, y: 0, z: 0 };
    this._earFn = () => this._ear;
    this._stepAt = { x: 0, y: 0, z: 0 };
    this._stepOpt = { gain: 0, volume: 0, wet: false, snow: false, surface: 'asphalt' };
    this._offs = [];
    if (ctx.events && typeof ctx.events.on === 'function') {
      this._offs.push(ctx.events.on('player:teleport', () => this.reset()));
    }
    /** The scenes of the street (musicians, artists, stalls, queues, terraces ...): scenes.js. */
    this.scenes = opts.scenes === false ? null : new Scenes(this);
    /** Where the costumed pairs stand (sites.js). */
    this._costumeSites = sitesOf(ctx.city && ctx.city.id).costumes;
    /** Dogs on leads (dogs.js). */
    this.dogs = opts.dogs === false ? null : new Dogs(this);
    const nav = ctx.world && ctx.world.nav;
    if (nav && !nav.empty) this._bindNav(nav);
  }

  /** Does a street carry a trolleybus or a tram (tier B of street.md 2.1)? Gorokhovaya is `tertiary` on the map. */
  _mainStreet(e, x, z) {
    if (this.edgeWired[e]) return true;
    const cls = this.g.className(e);
    if (cls === 'service' || cls === 'living_street') return false;
    const tram = this.nav.tram;
    return !!tram && typeof tram.nearest === 'function' && tram.nearest(x, z, 9, _tramHit) >= 0;
  }

  _bindNav(nav) {
    this.nav = nav;
    const g = nav.streets;
    this.g = g;
    this.walk = nav.walk;
    addSquares(this.walk, theCity().people.squaresMore);
    for (let i = 0; i < this.cap; i++) this.cursors.push(new WalkCursor(nav.walk));
    this.edgeZone = new Uint8Array(g.edgeCount).fill(255);
    this.edgeSideK = new Float32Array(g.edgeCount * 3).fill(1);
    /** Streets with the wires of a trolleybus over them: main streets (tier B, street.md 2.1) whatever their class. */
    this.edgeWired = new Uint8Array(g.edgeCount);
    for (const r of (nav.transit && nav.transit.routes) || []) {
      if (r.type !== 'trolleybus' || nav.transit.graphOf(r) !== g) continue;
      for (const run of r.runs) for (const de of run.des) this.edgeWired[de >> 1] = 1;
    }
    /** Paths that run inside a building (indoor corridors, a roof garden over a hall): nobody spawns there. */
    this.edgeIndoor = new Uint8Array(g.edgeCount);
    // footways beside a street: on which side of a -> b the carriageway lies (+1 right, -1 left, 0 none) and how
    // far one may step towards it from the walking line
    this.edgeKerbSide = new Int8Array(g.edgeCount);
    this.edgeKerbRoom = new Float32Array(g.edgeCount).fill(9);
    // paths that are not a carriageway's own (footways, pedestrian streets): the band of ground they may use,
    // lateral metres in the a -> b frame up to the walls, the kerb, water or lawns, measured on the near tiles
    this.laneBandLo = new Float32Array(g.edgeCount * 3);
    this.laneBandHi = new Float32Array(g.edgeCount * 3);
    this.laneRoomOk = new Uint8Array(g.edgeCount * 3);
    this.laneRoomVer = new Int32Array(g.edgeCount * 3).fill(-1);
    /** Pavements nobody walks on: 0 not looked at, 1 a real one, 2 between the two roads of a divided street. */
    this.laneMedian = new Uint8Array(g.edgeCount * 3);
    this._scanKind = 0;
    this._laneOf = new Int32Array(g.edgeCount * 3).fill(NONE);
    const ahead = (c) => this._ahead(c);
    for (const c of this.cursors) c.ahead = ahead;
    this._cursorAgent = new Map();
    this.cursors.forEach((c, i) => {
      c._agent = i;
    });
  }

  /* ------------------------------------------------------------------------------------------ settings */

  _readSettings() {
    const s = this.ctx.settings;
    if (!s || typeof s.get !== 'function') return;
    const get = (k, d) => {
      const v = s.get(k);
      return typeof v === 'number' ? v : d;
    };
    this.density = get('pedestrians.density', 0.6);
    this.drawDist = get('pedestrians.distance', 220);
    this.radius = this.drawDist + 20;
    this.maxAgents = Math.min(this.cap - 40, get('pedestrians.max', 1200));
    this.lodNear = get('pedestrians.lodNear', 18);
    this.lodMid = get('pedestrians.lodMid', 60);
    this.lodFar = get('pedestrians.lodFar', 140);
  }

  _readClock() {
    const ctx = this.ctx;
    const env = ctx.env || {};
    const w = ctx.world && ctx.world.weather;
    const day = env.dayOfYear || 172;
    const hour = typeof env.time === 'number' ? env.time : 13;
    this._envDay = env.dayOfYear;
    this.demand.setClock({ hour, dayOfYear: day, weather: w && w.factors ? w.factors : { residents: 1, tourists: 1, sitting: 1 } });
    const month = this.demand.month;
    let temp = this._airTemp();
    if (!Number.isFinite(temp)) temp = MONTH_TEMP[month];
    const W = this.weather;
    W.temp = temp;
    W.rain = w && typeof w.rain === 'number' ? w.rain : 0;
    W.snow = w && typeof w.snow === 'number' ? w.snow : 0;
    // on ice and slush: short careful steps, a fifth slower (life.md 6.3 [E]): snow falling or lying, or a thaw after frost in the winter months
    this.stepK = W.snow > 0.1 || ((month > 10 || month < 3) && temp < 1.5) ? 0.82 : 1;
    W.sun = w && typeof w.sunshine === 'number' ? w.sunshine : 0.5;
    W.school = !this.demand.weekend && (month < 5 || month > 7);
    this.hour = hour;
    this.day = day;
    if (W.rain < 0.04) this._foldUmbrellas();
  }

  /** The rain is over (or has turned to dry snow): the umbrellas come down, the arm swings again. */
  _foldUmbrellas() {
    for (let i = 0; i < this.cap; i++) {
      if (this.umb[i] < 0) continue;
      this.umb[i] = -1;
      if ((this.arms[i] & 15) === ARM.UMBRELLA) this.arms[i] = (this.arms[i] & ~15) | ARM.SWING;
      if ((this.armsWalk[i] & 15) === ARM.UMBRELLA) this.armsWalk[i] = (this.armsWalk[i] & ~15) | ARM.SWING;
    }
  }

  /** Air temperature now, NaN when nobody tells. */
  _airTemp() {
    const w = this.ctx.world && this.ctx.world.weather;
    if (w && typeof w.temperature === 'number') return w.temperature;
    const env = this.ctx.env;
    return env && typeof env.temperature === 'number' ? env.temperature : NaN;
  }

  /**
   * The clock, the calendar or the weather set to another hour or season in the menu: what the hour asks for is
   * worked out at once, and when the air is some 8 degrees off what the people are dressed for they are
   * replaced: nobody strolls through the snow in a T-shirt, nor sits at a table that is gone for the winter.
   * Slow changes (a day going by, a front coming in) are taken by people leaving and others arriving.
   */
  _leap(dt) {
    const env = this.ctx.env || {};
    const w = this.ctx.world && this.ctx.world.weather;
    if (this._clockAt >= 0 && this._time - this._clockAt > 0.5) {
      const dh = typeof env.time === 'number' ? Math.abs(env.time - this.hour) : 0;
      const rain = w && typeof w.rain === 'number' ? w.rain : 0;
      if (Math.min(dh, 24 - dh) > 0.4 || env.dayOfYear !== this._envDay || Math.abs(rain - this.weather.rain) > 0.25) this._clockAt = -1;
    }
    const T = this._airTemp();
    if (!(T === T)) return;
    if (!(this._dressT === this._dressT)) this._dressT = T;
    const still = Math.abs(T - this._lastT) < 0.6 * dt; // (the weather eases over to its new state)
    this._lastT = T;
    if (Math.abs(T - this._dressT) < 8) {
      this._dressT += (T - this._dressT) * Math.min(1, dt / 300);
      return;
    }
    if (!still) return;
    this._dressT = T;
    this.seasonLeaps++;
    this.reset();
  }

  /* ------------------------------------------------------------------------------------------ zones */

  /** The zone of an edge's walk lanes (cached once the tile under it is read). */
  zoneOf(e) {
    const z0 = this.edgeZone[e];
    if (z0 !== 255) return z0;
    const g = this.g;
    const len = g.edgeLen[e];
    g.sample(e * 2, len * 0.5, 0, _sample, 0);
    const mx = _sample.x;
    const mz = _sample.z;
    const hx = _sample.hx;
    const f = g.edgeFlags[e];
    const drivable = ((g.deFlags[e * 2] | g.deFlags[e * 2 + 1]) & DE.DRIVE) !== 0;
    const cls = g.className(e);
    const name = g.nameOf(e) || '';
    let zone = ZONE.C;
    let cache = true;
    let north = -1; // for footways beside a street: 1 north of it, 0 south
    if (f & (EDGE.GATED | EDGE.PRIVATE)) zone = ZONE.D;
    else if (this.walk.squareAt(mx, mz) >= 0) zone = ZONE.SQUARE;
    else if (drivable) {
      zone = cls === 'service' || cls === 'living_street' ? (name ? ZONE.C : ZONE.D) : streetZone(cls, name, (g.deLanes[e * 2] || 0) + (g.deLanes[e * 2 + 1] || 0), mx, mz);
      if (zone === ZONE.C && this._mainStreet(e, mx, mz)) zone = ZONE.B;
      // pavement sides: side 1 is left of a -> b, which is north when the edge runs east
      this.edgeSideK[e * 3 + 1] = sideFactor(zone, hx > 0 ? 1 : 0);
      this.edgeSideK[e * 3 + 2] = sideFactor(zone, hx > 0 ? 0 : 1);
    } else if (cls === 'pedestrian' || (name && !(f & EDGE.SIDEWALK))) {
      zone = streetZone(cls, name, 0, mx, mz);
      if (zone === ZONE.C || zone === ZONE.B) zone = ZONE.PEDESTRIAN;
    } else {
      const sidewalk = (f & EDGE.SIDEWALK) !== 0;
      const e2 = g.nearest(mx, mz, sidewalk ? 30 : 12, _hit, 1);
      if (e2 >= 0 && !((g.edgeFlags[e2] & (EDGE.GATED | EDGE.PRIVATE)) !== 0)) {
        const c2 = g.className(e2);
        const n2 = g.nameOf(e2) || '';
        zone = c2 === 'service' || c2 === 'living_street' ? (n2 ? ZONE.C : ZONE.D) : streetZone(c2, n2, (g.deLanes[e2 * 2] || 0) + (g.deLanes[e2 * 2 + 1] || 0), mx, mz);
        if (zone === ZONE.C && n2 && this._mainStreet(e2, _hit.x, _hit.z)) zone = ZONE.B;
        north = mz < _hit.z ? 1 : 0;
        if (!sidewalk && zone !== ZONE.D) zone = zone === ZONE.N1 || zone === ZONE.N2 || zone === ZONE.A ? zone : ZONE.C;
        // keep off the carriageway: the kerb is half the street's width from its centre line
        const rgt = (_hit.x - mx) * -_sample.hz + (_hit.z - mz) * _sample.hx;
        this.edgeKerbSide[e] = rgt > 0 ? 1 : -1;
        this.edgeKerbRoom[e] = Math.max(0, _hit.dist - g.edgeWidth[e2] * 0.5 - 0.6);
      } else if (this.places && this.places.hasTile(mx, mz)) {
        // a garden path is cut out of the garden's area: look beside it too
        const P = this.places;
        const ox = -_sample.hz * (g.edgeWidth[e] * 0.5 + 1.5);
        const oz = _sample.hx * (g.edgeWidth[e] * 0.5 + 1.5);
        zone = P.inPark(mx, mz) || P.inPark(mx + ox, mz + oz) || P.inPark(mx - ox, mz - oz) ? ZONE.GARDEN : ZONE.D;
      } else {
        zone = ZONE.GARDEN;
        cache = false;
      }
      if (cls === 'steps') zone = zone === ZONE.GARDEN ? ZONE.GARDEN : ZONE.C;
      // a path that runs inside a building (indoors, a roof garden over a hall, a way through a house whose
      // passage the data does not have) is not walked at street level: 3 m or more of it inside, or 40 %
      if (cache && this.places && this.places.hasTile(mx, mz)) {
        const n = Math.max(3, Math.min(24, Math.round(len / 1.5)));
        let inB = 0;
        let run = 0;
        let runMax = 0;
        for (let k = 0; k < n; k++) {
          g.sample(e * 2, (len * (k + 0.5)) / n, 0, _sample, 0);
          if (this.places.blockedAt(_sample.x, _sample.z) === BLOCK.BUILDING) {
            inB++;
            run++;
            if (run > runMax) runMax = run;
          } else run = 0;
        }
        this.edgeIndoor[e] = inB >= n * 0.4 || (runMax * len) / n >= 3 ? 1 : 0;
      }
    }
    if (north >= 0) this.edgeSideK[e * 3] = sideFactor(zone, north);
    // kept once the ground under the edge is read (till then whether it runs indoors is not known; the far
    // specks ask about edges whose tiles never were read)
    if (cache && (!this.places || this.places.hasTile(mx, mz))) this.edgeZone[e] = zone;
    return zone;
  }

  /* ------------------------------------------------------------------------------------------- lanes */

  /** The walk lanes within the simulated radius and how many people each expects. */
  _rebuildLanes() {
    const g = this.g;
    const w = this.walk;
    const laneOf = this._laneOf;
    for (let k = 0; k < this.nLanes; k++) laneOf[this.laneId[k]] = NONE;
    const n = g.edgesInRadius(this.cx, this.cz, this.radius, this._edgeBuf, 2);
    let nl = 0;
    let total = 0;
    const R2 = this.radius * this.radius;
    const dens = this.density;
    const subway = this.places;
    const dB = this.demand.density(ZONE.B);
    // round the player the street comes nearer its real crowd (the density setting thins the city to save the
    // frame; within ~80 m, where every face is seen, the share is raised by up to 45 %, never above life)
    const boost = dens > 0 ? Math.min(Math.max(dens, 1), dens * NEAR_BOOST) / dens : 1;
    for (let q = 0; q < n && nl < this.laneId.length; q++) {
      const e = this._edgeBuf[q];
      const f = g.edgeFlags[e];
      if (f & EDGE.TUNNEL) continue;
      if (f & EDGE.CROSSING) continue; // crossings are walked over, not along
      const len = g.edgeLen[e];
      // the part of the edge inside the circle, from five samples
      let inside = 0;
      let mx = 0;
      let mz = 0;
      for (let k = 0; k < 5; k++) {
        g.sample(e * 2, (len * (k + 0.5)) / 5, 0, _sample, 0);
        const dx = _sample.x - this.cx;
        const dz = _sample.z - this.cz;
        if (dx * dx + dz * dz < R2) inside++;
        if (k === 2) {
          mx = _sample.x;
          mz = _sample.z;
        }
      }
      if (inside === 0) continue;
      const zone = this.zoneOf(e);
      if (this.edgeIndoor[e]) continue;
      let d = this.demand.density(zone);
      // metro entrances (life.md 4.7, 6.2): tier B x 2.5 within 80 m (on the pavements and the paths, not in the
      // drives of the yards behind the houses: eight people walked up and down one by the canal)
      const drive = zone === ZONE.D && ((this.g.deFlags[e * 2] | this.g.deFlags[e * 2 + 1]) & DE.DRIVE) !== 0;
      if (!drive && subway && subway.nearest(PLACE.SUBWAY, mx, mz, 150, _phit)) d = Math.max(d, dB * metroFactor(_phit.d) * (zone === ZONE.D || zone === ZONE.GARDEN ? 0.3 : 1));
      const lump = 0.5 + hashFloat('ped-lump', e) * 1.0;
      const dm = hyp(mx - this.cx, mz - this.cz);
      const near = boost > 1 ? 1 + (boost - 1) * (1 - Math.max(0, Math.min(1, (dm - 70) / 60))) : 1;
      for (let side = 0; side < 3; side++) {
        if (!w.walkable(e, side)) continue;
        const id = e * 3 + side;
        if (side > 0 && this.median(id)) continue;
        laneOf[id] = nl;
        this.laneId[nl] = id;
        this.laneZone[nl] = zone;
        let perM = (d * this.edgeSideK[id] * lump * dens * near) / 100;
        // a passage or a strip along a wall holds no more than its width lets walk: two streams through a metre
        // of paving at the density of Nevsky stand still
        if (perM > 0.2) {
          if (this.laneRoomOk[id] === 0) this._measureRoom(id);
          if (this.laneRoomOk[id] === 1) perM = Math.min(perM, paveMost(this.laneBandHi[id] - this.laneBandLo[id]));
        }
        const exp = (perM * len * inside) / 5;
        this.laneExp[nl] = exp;
        this.laneCnt[nl] = 0;
        total += exp;
        nl++;
      }
    }
    this.nLanes = nl;
    // squares: people standing and strolling on them
    let fixed = 0;
    const sq = w.squares;
    this._squareExp = this._squareExp && this._squareExp.length >= sq.length ? this._squareExp : new Float32Array(sq.length);
    const sqK = this.demand.density(ZONE.SQUARE) / 16;
    for (let i = 0; i < sq.length; i++) {
      const b = sq[i].bbox;
      const cx = Math.max(b[0], Math.min(this.cx, b[2]));
      const cz = Math.max(b[1], Math.min(this.cz, b[3]));
      const dd = hyp(cx - this.cx, cz - this.cz);
      let e = 0;
      if (dd < this.radius) {
        const name = (sq[i].name || '').toLowerCase();
        const lm = this._squareLandmark(i);
        const per = squarePeak(name, lm);
        // the share of the square inside the circle, roughly
        const sw = b[2] - b[0];
        const sh = b[3] - b[1];
        const share = Math.min(1, (Math.PI * this.radius * this.radius) / Math.max(1, sw * sh));
        e = ((sq[i].area * per) / 1000) * sqK * dens * share * 0.6;
      }
      this._squareExp[i] = e;
      fixed += e;
    }
    this.expectedFixed = fixed;
    // the cap: when the street holds more people than may live, keep the near ones and thin out the far ones
    // (at 250 m a person is a few pixels), never above the real density
    // (the figures of the scenes, as counted at the last rebuild, have their places first)
    const all = total + fixed;
    const room = this.maxAgents - (this.scenes ? Math.min(this.scenes.n, this.maxAgents * 0.4) : 0);
    let k = 1;
    if (all > room) {
      let wsum = fixed;
      for (let q = 0; q < nl; q++) {
        const wt = this._distW(this.laneId[q]);
        this._cum[q] = wt;
        wsum += this.laneExp[q] * wt;
      }
      k = room / wsum;
      total = 0;
      for (let q = 0; q < nl; q++) {
        this.laneExp[q] *= Math.min(1, k * this._cum[q]);
        total += this.laneExp[q];
      }
      const kf = Math.min(1, k);
      for (let i = 0; i < sq.length; i++) this._squareExp[i] *= kf;
      fixed *= kf;
    }
    this.expected = total;
    this.expectedFixed = fixed;
    this._scale = Math.min(1, k);
    // count who is where
    for (let i = 0; i < this.cap; i++) {
      if (this.mode[i] === MODE.FREE) continue;
      const c = this.cursors[i];
      const ln = this.mode[i] === MODE.WALK || this.mode[i] === MODE.STAND ? laneOf[c.wd >> 1] : NONE;
      this.lane[i] = ln;
      if (ln >= 0) this.laneCnt[ln]++;
    }
  }

  /** Weight of a lane in the population budget by its distance from the player: 1 within 70 m, a third half way, 0.12 at the rim. */
  _distW(id) {
    const e = (id / 3) | 0;
    this.g.sample(e * 2, this.g.edgeLen[e] * 0.5, 0, _sample, 0);
    const d = hyp(_sample.x - this.cx, _sample.z - this.cz);
    const t = Math.max(0, Math.min(1, (d - 70) / (this.radius - 70)));
    return 0.12 + 0.88 * (1 - t) * (1 - t);
  }

  /* ------------------------------------------------------------------------------------------- camera */

  _readCamera() {
    const cam = this.ctx.camera;
    if (!cam || !cam.projectionMatrix) {
      this._hasCam = false;
      // the listener is where the player stands
      const p = this.ctx.player && this.ctx.player.position;
      if (p) {
        this.camX = p.x;
        this.camY = p.y + 1.6;
        this.camZ = p.z;
      }
      return;
    }
    this._hasCam = true;
    this._inv.copy(cam.matrixWorld).invert();
    this._m.multiplyMatrices(cam.projectionMatrix, this._inv);
    this._frustum.setFromProjectionMatrix(this._m);
    this.camX = cam.position.x;
    this.camY = cam.position.y;
    this.camZ = cam.position.z;
  }

  /** Could the camera see a person standing here? */
  visible(x, y, z) {
    if (!this._hasCam) return false;
    const dx = x - this.camX;
    const dz = z - this.camZ;
    if (dx * dx + dz * dz > this.drawDist * this.drawDist) return false;
    const s = this._sphere;
    s.center.set(x, y + 0.9, z);
    s.radius = 1.3;
    return this._frustum.intersectsSphere(s);
  }

  /* ------------------------------------------------------------------------------------------- agents */

  _alloc() {
    if (this.nFree === 0) return NONE;
    const i = this.free[--this.nFree];
    this.gen[i]++;
    this.count++;
    return i;
  }

  /** Remove an agent: give back what it holds (crossings, bench seats, fixed spot). */
  release(i) {
    if (this.mode[i] === MODE.FREE) return;
    const occ = this.nav && this.nav.occupancy;
    if (occ) {
      if (this.key1[i] >= 0) occ.crossLeave(this.key1[i]);
      if (this.key2[i] >= 0) occ.crossLeave(this.key2[i]);
      if (this.waitKey[i] >= 0) occ.crossWait(this.waitKey[i], -1);
    }
    this.key1[i] = this.key2[i] = this.waitKey[i] = NONE;
    this.nudge[i] = 0;
    this.file[i] = 0;
    this.act[i] = 0;
    this.pin[i] = 0;
    this.role[i] = 0;
    this.carNear[i] = this.carHold[i] = 0;
    if (this.seatTile[i] && this.places) this.places.freeSeat(this.seatTile[i], this.seat[i] >> 2, this.seat[i] & 3);
    this.seatTile[i] = null;
    this.seat[i] = NONE;
    if (this.fixedId[i] >= 0) {
      const f = this._fixedList[this.fixedId[i]];
      if (f && f.agent === i) f.agent = NONE;
      this.fixedId[i] = NONE;
    }
    if (this.lane[i] >= 0) this.laneCnt[this.lane[i]]--;
    this.lane[i] = NONE;
    this.mode[i] = MODE.FREE;
    this.leader[i] = NONE;
    this.free[this.nFree++] = i;
    this.count--;
    this.removed++;
  }

  /** Remove everyone (teleport, settings change). */
  reset() {
    for (let i = 0; i < this.cap; i++) if (this.mode[i] !== MODE.FREE) this.release(i);
    for (const f of this._fixedList) f.agent = NONE;
    this._fresh = true;
    this._freshAt = this._time;
    this._rebuildAt = -1;
    this._settle = 4;
    // the hour may have jumped with the place
    this._clockAt = -1;
    this._dressT = NaN;
  }

  /**
   * Is the ground round the centre read (the tiles under it and 120 m out)? The first fill after a jump waits
   * for it (at most 8 s), so that the lanes have their real zones and bands before anybody is placed.
   */
  _groundReady(x, z) {
    const P = this.places;
    if (!P || this._time - (this._freshAt || 0) > 8) return true;
    return P.hasTile(x, z) && P.hasTile(x + 120, z) && P.hasTile(x - 120, z) && P.hasTile(x, z + 120) && P.hasTile(x, z - 120);
  }

  /** Dress a new agent and write its record. */
  _dress(i, kind, seedA) {
    const r = reseed(this._lookRng, seedFrom('ped', seedA, this.serial++));
    const info = makeLook(r, kind, this.weather, this.rec, i * STRIDE, this._info);
    this.kind[i] = kind;
    this.vPref[i] = info.speed;
    this.umb[i] = info.umbrella;
    let arms = info.arms;
    // 25 % of people alone hold a phone in front of them, 10 % at the ear (life.md 6.3): set for singles later
    this.armsWalk[i] = arms;
    this.arms[i] = arms;
    this.jay[i] = r.next();
    this.head[i] = 0;
    this.headT[i] = 0;
    this.sit[i] = 0;
    this.act[i] = 0;
    this.pin[i] = 0;
    this.role[i] = 0;
    this.v[i] = 0;
    this.phase[i] = r.next();
    this.steps.reset(i);
    this.walked[i] = 0;
    this.nextStop[i] = 40 + r.next() * 80;
    this.think[i] = r.next() * 0.5;
    this.blocked[i] = 0;
    this.headOn[i] = 0;
    this.squeezeT[i] = 0;
    this.lag[i] = 0;
    this.byPlayer[i] = 0;
    this.leader[i] = NONE;
    this.why[i] = WHY.NONE;
    this.timer[i] = 0;
    this.shift[i] = 0;
    this.key1[i] = this.key2[i] = this.waitKey[i] = NONE;
    this.go[i] = 0;
    this.plan[i] = NONE;
    this.planFrom[i] = NONE;
    this.sideLo[i] = -9;
    this.sideHi[i] = 9;
    this.joinWd[i] = NONE;
    return info;
  }

  /** Put agent `i` on a lane as a walker. */
  _placeWalker(i, wd, s, lateral) {
    const c = this.cursors[i];
    c.place(wd, s, lateral);
    this.nudge[i] = 0;
    this.file[i] = 0;
    c.sample(_sample);
    this.x[i] = _sample.x;
    this.y[i] = _sample.y;
    this.z[i] = _sample.z;
    this.hx[i] = _sample.hx;
    this.hz[i] = _sample.hz;
    this.yaw[i] = Math.atan2(-_sample.hx, -_sample.hz);
    this.mode[i] = MODE.WALK;
    const ln = this._laneOf[wd >> 1];
    this.lane[i] = ln;
    if (ln >= 0) this.laneCnt[ln]++;
  }

  /**
   * A person's own lateral place on a lane (`r` uniform 0..1): right of the middle of a narrow path; spread over
   * a wide pavement with a lean to the right (on Nevsky both directions share the whole width).
   */
  _keepRight(wd, r) {
    this._band(wd);
    const c = (this._lo + this._hi) * 0.5;
    const room = Math.max(0, (this._hi - this._lo) * 0.5 - 0.35);
    if (room > 1.4) return c + room * (-0.4 + 1.25 * r);
    return c + Math.min(room, 0.25 + room * (0.2 + 0.7 * r));
  }

  /**
   * The walkable band of a lane in the walker's frame (lateral metres, + = right of the heading) into
   * `this._lo`, `this._hi`: the mapped half width, widened to the measured free ground of footways and
   * pedestrian streets (Nevsky's pavements are mapped as 3 m footways on 8-10 m of paving).
   */
  _band(wd) {
    const hw = this.walk.halfWidth(wd);
    let lo = -hw;
    let hi = hw;
    const lane = wd >> 1;
    let ok = this.laneRoomOk[lane];
    if (ok === 0 && this.laneRoomVer[lane] !== this.places.version) ok = this._measureRoom(lane);
    if (ok === 1) {
      // measured on the ground (a -> b frame; going b -> a, left and right swap)
      if (wd & 1) {
        lo = -this.laneBandHi[lane];
        hi = -this.laneBandLo[lane];
      } else {
        lo = this.laneBandLo[lane];
        hi = this.laneBandHi[lane];
      }
    } else if (wdSide(wd) === 0) {
      // not measured: keep off the carriageway the nav says runs beside this footway
      const e = wdEdge(wd);
      const ks = this.edgeKerbSide[e];
      if (ks !== 0) {
        const room = this.edgeKerbRoom[e] + 0.3;
        // the carriageway is on the walker's right when it is right of a -> b and the walker goes a -> b
        if ((ks > 0) === ((wd & 1) === 0)) hi = Math.min(hi, room);
        else lo = Math.max(lo, -room);
      }
    }
    this._lo = lo;
    this._hi = hi;
  }

  /**
   * Measure once the ground a walk lane may use (a footway, a pedestrian street, the pavement of a street):
   * from a few points of its middle part, look sideways for walls, the roadway, water and lawns. A line drawn
   * on the carriageway or in a wall (common for mapped sidewalks) is moved onto the pavement beside it.
   * Returns 1 when measured, 2 when not applicable (a lane shared with cars with no paving beside it, no ground),
   * 0 when its tiles are not read yet.
   */
  _measureRoom(lane) {
    const g = this.g;
    const P = this.places;
    const e = (lane / 3) | 0;
    const side = lane - e * 3;
    const shared = side === 0 && ((g.deFlags[e * 2] | g.deFlags[e * 2 + 1]) & DE.DRIVE) !== 0;
    if (shared && P && typeof P.blockedAt === 'function') return this._measureYard(lane);
    if (shared || (g.edgeFlags[e] & EDGE.CROSSING) !== 0 || !P || typeof P.blockedAt !== 'function') {
      this.laneRoomOk[lane] = 2;
      return 2;
    }
    const wd0 = lane << 1;
    const len = g.edgeLen[e];
    const n = Math.max(1, Math.min(5, Math.round(len / 12)));
    const hw = Math.max(0.5, this.walk.halfWidth(wd0));
    let lo = -1e9;
    let hi = 1e9;
    let sumLo = 0;
    let sumHi = 0;
    let used = 0;
    let road = 0;
    for (let k = 0; k < n; k++) {
      const s = len * (0.2 + (0.6 * (k + 0.5)) / n);
      this.walk.sample(wd0, s, 0, _sample, 0);
      const x = _sample.x;
      const z = _sample.z;
      const rx = -_sample.hz; // right of a -> b
      const rz = _sample.hx;
      const b0 = P.blockedAt(x, z);
      if (b0 === BLOCK.UNKNOWN) return this._roomLater(lane); // the tile is not read yet: measure later
      let sLo;
      let sHi;
      if (b0 === BLOCK.FREE) {
        const r = this._scan(x, z, rx, rz, 0, SCAN_BLOCKED);
        const l = this._scan(x, z, -rx, -rz, 0, SCAN_BLOCKED);
        if (r === -2 || l === -2) return this._roomLater(lane);
        sHi = r < 0 ? Math.min(ROOM_MAX, hw) : Math.max(0, r - 0.5);
        sLo = l < 0 ? -Math.min(ROOM_MAX, hw) : -Math.max(0, l - 0.5);
      } else if (b0 !== BLOCK.PASSAGE) {
        // drawn on the carriageway (or in a wall, on a lawn): the pavement is the nearest ground beside it
        const mode = b0 === BLOCK.ROADWAY ? SCAN_OFFROAD : SCAN_FREE;
        // look away from the carriageway only: a street's pavement lies outside its centre line, a sidewalk
        // footway on the far side of its kerb (else a median or a traffic island would do)
        const ks = side === 1 ? 1 : side === 2 ? -1 : this.edgeKerbSide[e];
        const r1 = ks > 0 ? -1 : this._scan(x, z, rx, rz, 0, mode);
        const rk = this._scanKind;
        const l1 = ks < 0 ? -1 : this._scan(x, z, -rx, -rz, 0, mode);
        const lk = this._scanKind;
        if (r1 === -2 || l1 === -2) return this._roomLater(lane);
        const right = r1 >= 0 && (l1 < 0 || r1 <= l1);
        const d1 = right ? r1 : l1;
        const k1 = right ? rk : lk;
        if (d1 < 0 || d1 > 4.5) {
          if (b0 === BLOCK.ROADWAY) road++;
          continue;
        }
        let near;
        let far;
        if (k1 === BLOCK.FREE) {
          const d2 = this._scan(x, z, right ? rx : -rx, right ? rz : -rz, d1, SCAN_BLOCKED);
          if (d2 === -2) return this._roomLater(lane);
          near = d1 + 0.15;
          far = d2 < 0 ? d1 + Math.min(ROOM_MAX, 2 * hw) : d2 - 0.5;
          // a strip of paving before an arcade (Gostiny Dvor): the walk goes on under it
          if (d2 >= 0 && this._scanKind === BLOCK.PASSAGE) far = Math.max(far, d2 + 1.2);
          // a strip narrower than a person: walk along the kerb
          if (far - near < 0.6) far = near + 0.6;
        } else if (k1 === BLOCK.PASSAGE) {
          // an arcade (Gostiny Dvor, the Passage): the pavement runs under it
          near = d1 + 0.2;
          far = d1 + 1.4;
        } else {
          // no pavement at all between the roadway and a wall: along the edge, wide enough for two to pass
          near = d1 - 1.35;
          far = d1 - 0.25;
        }
        sLo = right ? near : -far;
        sHi = right ? far : -near;
      } else continue; // in a passage: no use
      used++;
      sumLo += sLo;
      sumHi += sHi;
      if (sLo > lo) lo = sLo;
      if (sHi < hi) hi = sHi;
    }
    if (used > 0 && hi - lo < 0.6) {
      // the bands of the samples do not overlap enough (the kerb is not parallel to the line): their mean
      lo = sumLo / used;
      hi = sumHi / used;
    }
    if (used === 0 || hi - lo < 0.5) {
      // (a street's pavement with only carriageway round it is no pavement: `median`)
      this.laneRoomOk[lane] = side > 0 && road === n ? 3 : 2;
      return 2;
    }
    if (side === 0) {
      // (the ends of a short one round a corner lie nearer to the lanes than its middle)
      _range.lo = lo;
      _range.hi = hi;
      clearOfLanes(g, this.walk, wd0, _range, _near);
      lo = _range.lo;
      hi = _range.hi;
      this._clearOfModels(wd0, len, _range);
      lo = _range.lo;
      hi = _range.hi;
    }
    this.laneBandLo[lane] = lo;
    this.laneBandHi[lane] = hi;
    this.laneRoomOk[lane] = 1;
    return 1;
  }

  /**
   * Draw the edge of a band (`r.lo`, `r.hi`) back from the front of a hand-built landmark: its columns and pedestals
   * stand out from the mapped wall (the Mertens House: 0.9 m), and that wall itself is not in the tile data. At
   * least 1.2 m stay to walk on; at most 1.4 m are taken.
   */
  _clearOfModels(wd, len, r) {
    const w = this.ctx.world;
    const C = w && w.collision;
    const L = w && w.landmarks;
    if (!C || typeof C.blocked !== 'function' || !L || !L.ids || typeof L.get !== 'function') return;
    this.walk.sample(wd, len / 2, 0, _sample, 0);
    const cx = _sample.x;
    const cz = _sample.z;
    for (const id of L.ids) {
      const m = L.get(id);
      if (!m || hyp(m.x - cx, m.z - cz) > m.radius + len / 2 + 2) continue;
      const lo0 = r.lo;
      const hi0 = r.hi;
      for (let s = 0.4; s < len; s += 0.8) {
        this.walk.sample(wd, s, 0, _sample, 0);
        const dx = m.x - _sample.x;
        const dz = m.z - _sample.z;
        if (hyp(dx, dz) > m.radius + 1) continue;
        const rx = -_sample.hz; // right of a -> b
        const rz = _sample.hx;
        const side = dx * rx + dz * rz;
        if (Math.abs(side) < 0.3) continue;
        const at = (d) => C.blocked(_sample.x + rx * d, _sample.z + rz * d, 0.25, 0.5, 1.2);
        if (side < 0) while (r.lo < lo0 + 1.4 && r.hi - r.lo > 1.4 && at(r.lo)) r.lo += 0.2;
        else while (r.hi > hi0 - 1.4 && r.hi - r.lo > 1.4 && at(r.hi)) r.hi -= 0.2;
      }
    }
  }

  /**
   * The drive of a yard, a lane shared with cars: people keep to the paving beside the asphalt where there is any all
   * along it (the side with more of it), and walk on the asphalt only where there is none. As `_measureRoom`.
   */
  _measureYard(lane) {
    const e = (lane / 3) | 0;
    const len = this.g.edgeLen[e];
    if ((this.g.edgeFlags[e] & (EDGE.PASSAGE | EDGE.TUNNEL)) !== 0) {
      // through a house: what looks like free ground beside the drive is the house, where a hand-built landmark
      // stands for it (it is not in the tile data then): down the middle of the gateway
      this.walk.sample(lane << 1, len / 2, 0, _sample, 0);
      const b = this.places.blockedAt(_sample.x, _sample.z);
      if (b === BLOCK.UNKNOWN) return this._roomLater(lane);
      if (b !== BLOCK.PASSAGE && b !== BLOCK.BUILDING) {
        this.laneBandLo[lane] = -0.9;
        this.laneBandHi[lane] = 0.9;
        this.laneRoomOk[lane] = 1;
        return 1;
      }
    }
    const n = Math.max(2, Math.min(10, Math.round(len / 5)));
    let ok = 3; // bit 0: paving all along the right (a -> b), bit 1: the left
    let nearR = 0;
    let farR = 9;
    let nearL = 0;
    let farL = 9;
    for (let k = 0; k < n && ok; k++) {
      this.walk.sample(lane << 1, (len * (k + 0.5)) / n, 0, _sample, 0);
      const x = _sample.x;
      const z = _sample.z;
      const rx = -_sample.hz;
      const rz = _sample.hx;
      const b0 = this.places.blockedAt(x, z);
      if (b0 === BLOCK.UNKNOWN) return this._roomLater(lane);
      if (b0 !== BLOCK.ROADWAY) {
        ok = 0;
        break;
      }
      for (let q = 0; q < 2; q++) {
        if (!(ok & (1 << q))) continue;
        const s = q ? -1 : 1;
        const d1 = this._scan(x, z, rx * s, rz * s, 0, SCAN_OFFROAD);
        if (d1 === -2) return this._roomLater(lane);
        let d2 = -1;
        if (d1 >= 0 && this._scanKind === BLOCK.FREE) {
          d2 = this._scan(x, z, rx * s, rz * s, d1, SCAN_BLOCKED);
          if (d2 === -2) return this._roomLater(lane);
          if (d2 < 0) d2 = d1 + ROOM_MAX;
        }
        if (d2 - d1 < 0.9) {
          ok &= ~(1 << q);
          continue;
        }
        if (q) {
          nearL = Math.max(nearL, d1);
          farL = Math.min(farL, d2);
        } else {
          nearR = Math.max(nearR, d1);
          farR = Math.min(farR, d2);
        }
      }
    }
    if (farR - nearR < 0.9) ok &= ~1;
    if (farL - nearL < 0.9) ok &= ~2;
    if (!ok) {
      this.laneRoomOk[lane] = 2;
      return 2;
    }
    const right = ok === 1 || (ok === 3 && farR - nearR >= farL - nearL);
    const near = (right ? nearR : nearL) + 0.1;
    const far = Math.max(near + 0.5, Math.min(near + 2.4, (right ? farR : farL) - 0.4));
    this.laneBandLo[lane] = right ? near : -far;
    this.laneBandHi[lane] = right ? far : -near;
    this.laneRoomOk[lane] = 1;
    return 1;
  }

  /**
   * Step sideways from (x, z) along (dx, dz), starting `from` metres out: the distance to the first point that
   * is blocked (SCAN_BLOCKED), free (SCAN_FREE) or anything but the roadway (SCAN_OFFROAD), its kind in
   * `this._scanKind`. -1 when there is none within reach, -2 when a tile is not read.
   */
  _scan(x, z, dx, dz, from, mode) {
    const P = this.places;
    for (let d = from + 0.4; d <= from + ROOM_MAX + 0.01; d += 0.4) {
      const b = P.blockedAt(x + dx * d, z + dz * d);
      if (b === BLOCK.UNKNOWN) return -2;
      const hit = mode === SCAN_BLOCKED ? b !== BLOCK.FREE : mode === SCAN_FREE ? b === BLOCK.FREE : b !== BLOCK.ROADWAY;
      if (hit) {
        this._scanKind = b;
        return d;
      }
    }
    return -1;
  }

  /** Not measurable until more tiles are read. */
  _roomLater(lane) {
    this.laneRoomVer[lane] = this.places.version;
    return 0;
  }

  /**
   * Spawn a group of walkers on a lane at `s`.
   * @returns {number} how many were made
   */
  _spawnGroup(wd, s, zone, u) {
    const rng = this.rng;
    const cum = this.demand.mix(zone, this._mix);
    const total = cum[cum.length - 1] || 1;
    let kind = 0;
    const x = u * total;
    while (kind < 12 && cum[kind] <= x) kind++;
    if (kind === KIND.CHILD) kind = KIND.PARENT;
    // group size (life.md 6.1: alone 45 %, two 35 %, three or four 15 %, larger 5 %)
    let size = 1;
    let school = false;
    const r = rng.next();
    switch (kind) {
      case KIND.TOURIST:
        size = r < 0.22 ? 1 : r < 0.68 ? 2 : r < 0.94 ? 3 + (rng.next() < 0.4 ? 1 : 0) : 5;
        break;
      case KIND.STUDENT:
        size = r < 0.35 ? 1 : r < 0.62 ? 2 : 3 + Math.floor(rng.next() * 3);
        break;
      case KIND.ELDERLY:
        size = r < 0.7 ? 1 : 2;
        break;
      case KIND.PARENT:
        size = 2 + (r < 0.3 ? 1 : 0);
        break;
      case KIND.GUIDE:
        // on a school day a class on an excursion instead of tourists behind a guide (life.md 6.5: September-May,
        // weekdays 10:00-15:00): 20-30 children in pairs between two adults
        school = this.weather.school && this.hour >= 10 && this.hour < 15 && this.weather.temp > -12 && this.weather.rain < 0.5 && rng.next() < SCHOOL_SHARE;
        if (school) size = 2 + 2 * Math.round((10 + rng.next() * 5) * Math.max(0.45, Math.min(1, this.density)));
        else size = 1 + Math.round((6 + rng.next() * 14) * Math.max(0.45, Math.min(1, this.density)));
        break;
      case KIND.POLICE:
        size = 2;
        break;
      case KIND.CADET:
        size = 2 + Math.floor(rng.next() * 4);
        break;
      case KIND.COURIER:
      case KIND.CLEANER:
        size = 1;
        break;
      default:
        size = r < 0.66 ? 1 : r < 0.93 ? 2 : 3;
    }
    if (this.nFree < size + 4) return 0;
    const w = this.walk;
    let leaderLat = this._keepRight(wd, rng.next());
    const bLo = this._lo;
    const bHi = this._hi;
    const hw = (bHi - bLo) * 0.5;
    // behind a guide: as many columns 0.8 m apart as the pavement holds beside a way past for those who come the
    // other way (a group that filled the pavement from edge to edge stopped them, and they stopped its flank)
    // (a class walks in pairs, hand in hand: two columns 0.6 m apart, the second adult behind the last pair)
    const cols = school ? (2 * hw >= 1.5 ? 2 : 1) : Math.max(1, Math.min(3, Math.floor((2 * hw - 1.7) / 0.8) + 1));
    const gHalf = kind === KIND.GUIDE ? (cols - 1) * (school ? 0.3 : 0.4) : 0;
    // a guide walks where the whole group has room behind
    if (kind === KIND.GUIDE) leaderLat = this._guideLat(wd, leaderLat, gHalf);
    const abreast = size <= 3 && hw >= 1.2;
    const len = w.length(wd);
    // the whole group stands on this lane, behind its leader: fewer people on a short lane, the leader further on
    const backOf = (m) => (m <= 0 ? 0 : school ? 1.5 + Math.floor((m - 1) / cols) * 0.85 + (m === size - 1 ? 0.7 : 0) : kind === KIND.GUIDE ? 1.85 + Math.floor((m - 1) / cols) * 0.9 : abreast ? 0 : 0.95 * m);
    // the class: one age, one colour of vests or of hats
    const classH = school ? 1.2 + rng.next() * 0.22 : 0;
    const classCol = school ? SCHOOL_COLOURS[Math.floor(rng.next() * SCHOOL_COLOURS.length) % SCHOOL_COLOURS.length] : 0;
    const classHats = school && rng.next() < 0.35;
    // (a class is cut short by whole pairs: one adult stays in front, one behind)
    while (size > 1 && backOf(size - 1) > len - 0.6) size = school ? Math.max(1, size - 2) : size - 1;
    if (s < backOf(size - 1) + 0.3) s = Math.min(len, backOf(size - 1) + 0.3);
    let made = 0;
    let lead = NONE;
    for (let m = 0; m < size; m++) {
      let k = kind;
      if (m > 0) {
        if (school) k = m === size - 1 ? KIND.RESIDENT : KIND.CHILD;
        else if (kind === KIND.GUIDE) k = KIND.TOURIST;
        else if (kind === KIND.PARENT) k = m === 1 || rng.next() < 0.6 ? KIND.CHILD : KIND.RESIDENT;
        else if (kind === KIND.TOURIST && size >= 3 && m >= 2 && this.weather.temp > 5 && rng.next() < 0.5) k = KIND.CHILD;
      }
      const i = this._alloc();
      if (i < 0) break;
      // (the teacher in front leads as a guide does, without the guide's flag)
      this._dress(i, school && m === 0 ? KIND.RESIDENT : k, wd);
      let back = 0;
      let side = 0;
      if (school) {
        if (m === 0) this.kind[i] = KIND.GUIDE;
        const o = i * STRIDE;
        const L = LAYOUT;
        const child = k === KIND.CHILD;
        if (child) {
          const h = classH + (rng.next() - 0.5) * 0.14;
          this.rec[o + L.H] = h;
          this.rec[o + L.CHILD] = Math.max(0, Math.min(1, (1.55 - h) / 0.6));
        }
        let f = this.rec[o + L.FLAGS];
        if (classHats && child) {
          if (!(f & (FEAT.BEANIE | FEAT.CAP)) || (f & FEAT.TRICORN)) f = (f & ~(FEAT.HOOD | FEAT.TRICORN | FEAT.CAP | FEAT.BEANIE)) | (this.weather.temp < 12 ? FEAT.BEANIE : FEAT.CAP);
          this.rec[o + L.COL + REGION.HAT] = classCol;
        } else if (!classHats) {
          // a reflective vest over the jacket
          wearTop(this.rec, o, classCol);
        }
        f &= ~(FEAT.PHONE | FEAT.CUP | FEAT.HANDBAG);
        this.rec[o + L.FLAGS] = f;
        if (m > 0) {
          back = backOf(m) + rng.next() * 0.12;
          const col = (m - 1) % cols;
          side = m === size - 1 ? 0 : (col - (cols - 1) / 2) * 0.6 + (rng.next() - 0.5) * 0.08;
          // the pair hold hands: the inner hand of each
          if (child && cols === 2) this.armsWalk[i] = this.arms[i] = col === 0 ? ARM.HOLD * SCHOOL_HAND[0] + ARM.SWING * SCHOOL_HAND[1] : ARM.HOLD * SCHOOL_HAND[1] + ARM.SWING * SCHOOL_HAND[0];
          else this.armsWalk[i] = this.arms[i] = ARM.SWING + 16 * ARM.SWING;
        }
      } else if (m > 0) {
        if (kind === KIND.GUIDE) {
          back = 1.6 + Math.floor((m - 1) / cols) * 0.9 + rng.next() * 0.25;
          side = (((m - 1) % cols) - (cols - 1) / 2) * 0.8 + (rng.next() - 0.5) * 0.15;
        } else if (abreast) {
          side = m === 1 ? -0.62 : 0.62;
        } else {
          back = 0.95 * m;
          side = (rng.next() - 0.5) * 0.2;
        }
      }
      const sm = Math.max(0, Math.min(len, s - back));
      let lat = this._clampLat(wd, leaderLat + side);
      if (m === 0 && abreast && size === 3) lat = this._clampLat(wd, Math.max(bLo + 0.9, Math.min(bHi - 0.9, leaderLat)));
      this._placeWalker(i, wd, sm, lat);
      this.baseLat[i] = lat;
      this.back[i] = back;
      this.side[i] = side;
      this.gHalf[i] = m === 0 ? gHalf : 0;
      if (m === 0) {
        lead = i;
        // phones for people alone (life.md 6.3)
        if (size === 1 && (this.armsWalk[i] & 15) === ARM.SWING && kind !== KIND.POLICE && kind !== KIND.CLEANER) {
          const p = rng.next();
          if (p < 0.25) this.armsWalk[i] = (this.armsWalk[i] & ~15) | ARM.PHONE;
          else if (p < 0.35) this.armsWalk[i] = (this.armsWalk[i] & ~15) | ARM.EAR;
          this.arms[i] = this.armsWalk[i];
        }
      } else {
        this.leader[i] = lead;
        this.leaderGen[i] = this.gen[lead];
        this.vPref[i] = Math.max(this.vPref[i], this.vPref[lead] + 0.25);
      }
      made++;
    }
    // somebody alone with a dog on a lead (life.md 6.5: one walker in 12 of the ordinary streets in the morning
    // and the evening; here of those who can have one: residents and the elderly walking alone, a third of all)
    if (made === 1 && size === 1 && lead >= 0 && this.dogs && (kind === KIND.RESIDENT || kind === KIND.ELDERLY)) {
      const p = dogShare(zone, this.hour) * 2.5 * this.dogs.density;
      if (p > 0 && rng.next() < p) this.dogs.give(lead, rng);
    }
    // the group walks at the pace of its slowest member
    if (lead >= 0 && size > 1) {
      let vmin = this.vPref[lead];
      this.vPref[lead] = school ? 0.9 : Math.min(vmin, kind === KIND.GUIDE ? 0.8 : kind === KIND.POLICE ? 1.0 : vmin * 0.92);
      if (school) this.statsN.classes++;
      this.statsN.groups++;
    }
    this.spawned += made;
    return made;
  }

  /** Try to spawn one group where nobody sees it; returns the number of people made. */
  _spawnOne(initial) {
    const nl = this.nLanes;
    if (nl === 0) return 0;
    const cum = this._cum;
    let acc = 0;
    for (let q = 0; q < nl; q++) {
      const d = this.laneExp[q] - this.laneCnt[q];
      acc += d > 0 ? d : 0;
      cum[q] = acc;
    }
    if (acc < 0.5) return 0;
    const rng = this.rng;
    for (let tries = 0; tries < 6; tries++) {
      const u = rng.next() * acc;
      let lo = 0;
      let hi = nl - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (cum[mid] < u) lo = mid + 1;
        else hi = mid;
      }
      const id = this.laneId[lo];
      const wd = (id << 1) | (rng.next() < 0.5 ? 1 : 0);
      const len = this.walk.length(wd);
      const s = rng.next() * len;
      if (this.walk.offLimits(wd, s)) continue; // (out in the lanes of the street it joins)
      this.walk.sample(wd, s, 0, _sample, 2);
      const dx = _sample.x - this.cx;
      const dz = _sample.z - this.cz;
      if (dx * dx + dz * dz > this.radius * this.radius) continue;
      // nobody appears at the player's (or the camera's) elbow
      const ex = _sample.x - this.px;
      const ez = _sample.z - this.pz;
      if (ex * ex + ez * ez < SPAWN_CLEAR2) continue;
      if (this._shut.length > 0 && this._shutSpanAt(_sample.x, _sample.z, SPAN_GATE + 4)) continue;
      if (!initial && this._occupied(_sample.x, _sample.z, 1.5)) continue;
      // nor inside a car parked on the line (a yard driveway)
      if (this._park && this._park.parkedAt(_sample.x, _sample.z, CAR_PAD, null, _sample.y)) continue;
      if (!initial && this.visible(_sample.x, _sample.y, _sample.z)) {
        // in view: come out of a door, an arch or the metro next to this lane instead
        if (rng.next() < 0.3 && this._spawnFromSource(wd, s, this.laneZone[lo])) return 1;
        continue;
      }
      return this._spawnGroup(wd, s, this.laneZone[lo], rng.next());
    }
    return 0;
  }

  /** Somebody steps out of a door, an arch or a metro entrance near lane `wd` at `s` (within 40 m). */
  _spawnFromSource(wd, s, zone) {
    const rng = this.rng;
    this.walk.sample(wd, s, 0, _sample, 2);
    const kinds = [PLACE.SUBWAY, PLACE.ARCH, PLACE.SHOPDOOR, PLACE.DOOR];
    const kind = kinds[Math.floor(rng.next() * kinds.length)];
    if (!this.places || !this.places.nearest(kind, _sample.x, _sample.z, 40, _phit)) return false;
    // the source must itself lie out of the light of the camera's view only if it is not a doorway: doors are fine
    const sx = _phit.x - (kind === PLACE.SUBWAY ? 0 : _phit.nx * 0.45);
    const sz = _phit.z - (kind === PLACE.SUBWAY ? 0 : _phit.nz * 0.45);
    if ((sx - this.px) ** 2 + (sz - this.pz) ** 2 < SPAWN_CLEAR2) return false;
    const lane = this.walk.nearest(sx, sz, 12, _whit);
    if (lane < 0) return false;
    if (!this._laneOf || this._laneOf[lane >> 1] < 0) return false;
    if (this.nFree < 2) return false;
    const i = this._alloc();
    const cum = this.demand.mix(zone, this._mix);
    let k = 0;
    const x = rng.next() * (cum[cum.length - 1] || 1);
    while (k < 12 && cum[k] <= x) k++;
    if (k === KIND.GUIDE || k === KIND.CHILD || k === KIND.PARENT) k = KIND.RESIDENT;
    this._dress(i, k, lane);
    const dir = rng.next() < 0.5 ? 1 : 0;
    const wdj = lane | dir;
    const lat = this._clampLat(wdj, this._keepRight(wdj, rng.next()));
    this.baseLat[i] = lat;
    const len = this.walk.length(wdj);
    const sj = dir ? len - _whit.s : _whit.s;
    this.x[i] = sx;
    this.z[i] = sz;
    this.y[i] = this._heightAt(sx, sz);
    this._startJoin(i, wdj, Math.max(0, Math.min(len, sj)), lat);
    this.spawned++;
    return true;
  }

  _heightAt(x, z) {
    const h = this.g.heights;
    try {
      const y = h.walk(x, z, 0);
      if (Number.isFinite(y)) return y;
    } catch (err) {
      /* no ground there */
    }
    return h.curb || 0.15;
  }

  /** Walk straight from where the agent is to lane `wd` at `s`, then walk on along it. */
  _startJoin(i, wd, s, lat) {
    this.walk.sample(wd, s, lat, _sample, 2);
    this.tx[i] = _sample.x;
    this.tz[i] = _sample.z;
    this.joinWd[i] = wd;
    this.joinS[i] = s;
    this.baseLat[i] = lat;
    this.mode[i] = MODE.JOIN;
    this.lane[i] = NONE;
  }

  /* ------------------------------------------------------------------------------------- fixed spots */

  /**
   * Fixed spots near the player: people waiting at stops, sitting on benches, standing on squares, the
   * costumed pairs. Each spot keeps its person while it is wanted; a new person is only placed out of view.
   */
  _rebuildFixed() {
    const list = this._fixedList;
    for (const f of list) f.wanted = false;
    const hour = this.hour;
    const rng = this.rng;
    const slot = Math.floor((this.day * 24 + hour) * 4); // quarter hours
    const P = this.places;
    const dens = this.density * (this._scale || 1);
    this.benches = !!(this.ctx.world && this.ctx.world.props);
    const want = (key, make) => {
      let f = this.fixed.get(key);
      if (!f) {
        f = make();
        if (!f) return;
        f.key = key;
        f.agent = NONE;
        f.id = list.length;
        list.push(f);
        this.fixed.set(key, f);
      }
      // (nobody is put on a draw span that is shut; who was there walks off)
      f.wanted = !(this._shut.length > 0 && this._shutSpanAt(f.x, f.z, SPAN_GATE));
    };
    if (P) {
      // stops: 0..5 people waiting (life.md 4.5), more at the peaks
      const resH = this.demand.residentHour;
      P.forEach(PLACE.STOP, this.cx, this.cz, this.radius, (x, z, d, sh, t, k) => {
        const n = Math.round((0.5 + 4 * resH) * Math.min(1.2, dens * 1.6) * (0.5 + hashFloat('stop-n', t.key, k, slot >> 2)));
        for (let m = 0; m < n; m++) {
          want(`s${t.key}:${k}:${m}`, () => {
            // along the kerb and a little back from it (the stop stands to the right of the traffic), facing the road
            const b = d >= 0 ? d * DEG : 0;
            const ax = Math.sin(b);
            const az = -Math.cos(b);
            const ox = ((m % 4) - 1.5) * 1.1 + (hashFloat('stop-x', t.key, k, m) - 0.5) * 0.35;
            const oz = 0.4 + Math.floor(m / 4) * 0.9 + hashFloat('stop-z', t.key, k, m) * 0.3;
            // away from the road = right of the traffic = (-az, ax)
            return { type: WHY.STOP, x: x + ax * ox - az * oz, z: z + az * ox + ax * oz, yaw: b - Math.PI / 2, kind: KIND.RESIDENT };
          });
        }
      });
      // leaflet distributors at the metro doors (life.md 6.5), by day
      if (hour >= 9 && hour < 20 && this.weather.rain < 0.4) {
        P.forEach(PLACE.SUBWAY, this.cx, this.cz, this.radius, (x, z, a, b, t, k) => {
          const n = hashFloat('leaflet', t.key, k, slot >> 4) < Math.min(1, dens * 1.4) ? 1 + (hashFloat('leaflet-n', t.key, k) < 0.4 ? 1 : 0) : 0;
          for (let m = 0; m < n; m++) {
            want(`l${t.key}:${k}:${m}`, () => {
              // 2-4 m from the door on open pavement, half turned towards the passers-by
              for (let q = 0; q < 8; q++) {
                const ang = hashFloat('leaflet-a', t.key, k, m, q) * Math.PI * 2;
                const r = 2 + hashFloat('leaflet-r', t.key, k, m, q) * 2;
                const px = x + Math.cos(ang) * r;
                const pz = z + Math.sin(ang) * r;
                if (P.blockedAt(px, pz) !== BLOCK.FREE) continue;
                const yaw = Math.atan2(px - x, -(pz - z)) + (hashFloat('leaflet-y', t.key, k, m) - 0.5) * 2;
                return { type: WHY.LEAFLET, x: px, z: pz, yaw, kind: hashFloat('leaflet-k', t.key, k, m) < 0.5 ? KIND.STUDENT : KIND.RESIDENT };
              }
              return null;
            });
          }
        });
      }
      // smokers by the doors (life.md 6.5: one in four of the office and bar doors by day, that is about one in
      // fifteen of all the doors here, the stairs of the flats among them), out for 3-5 minutes
      if (hour >= 8 && hour < 23 && this.weather.rain < 0.3) {
        const share = (0.067 * (hour >= 18 ? 1.4 : 1)) * Math.min(1.2, dens * 1.6);
        P.forEach(PLACE.DOOR, this.cx, this.cz, Math.min(this.radius, 160), (x, z, nx, nz, t, k) => {
          if (hashFloat('smoke', t.key, k, slot) >= share) return;
          const n = hashFloat('smoke-n', t.key, k, slot) < 0.3 ? 2 : 1;
          for (let m = 0; m < n; m++) {
            want(`d${t.key}:${k}:${slot}:${m}`, () => {
              const out = 1.2 + hashFloat('smoke-o', t.key, k, m) * 1.4;
              const side = (m - (n - 1) / 2) * 0.75 + (hashFloat('smoke-s', t.key, k, m) - 0.5) * 0.6;
              const px = x + nx * out - nz * side;
              const pz = z + nz * out + nx * side;
              if (P.blockedAt(px, pz) !== BLOCK.FREE) return null;
              // face along the wall, the two of a pair towards each other
              const sg = m === 0 ? 1 : -1;
              const yaw = Math.atan2(-nz * sg, -nx * sg) + (hashFloat('smoke-y', t.key, k, m) - 0.5) * 1.2;
              return { type: WHY.SMOKE, x: px, z: pz, yaw, kind: KIND.RESIDENT, life: 180 + hashFloat('smoke-l', t.key, k, m) * 120 };
            });
          }
        });
      }
      // leaning on the canal railings and the parapets of the Neva, facing the water (life.md 6.5): warm dry
      // days, most on summer evenings; 1 per 8 m of railing and 1 per 5 m of parapet at the peak
      const railP = this._railShare(hour) * Math.min(1.2, dens * 1.6);
      if (railP > 0.002) {
        const R2 = this.radius * this.radius;
        let nRail = 0;
        for (let l = 0; l < this.nLanes && nRail < RAIL_MAX; l++) {
          const zn = this.laneZone[l];
          if (zn !== ZONE.EMB && zn !== ZONE.NEVA && zn !== ZONE.GRIB) continue;
          const id = this.laneId[l];
          const spots = this._railSpots(id, zn === ZONE.NEVA ? 0.85 : 0.5);
          if (!spots) continue;
          const per = zn === ZONE.NEVA ? 1 : 0.62;
          for (let k = 0; k < spots.length && nRail < RAIL_MAX; k += 3) {
            const x = spots[k];
            const z = spots[k + 1];
            if (!(x === x)) continue;
            const dx = x - this.cx;
            const dz = z - this.cz;
            if (dx * dx + dz * dz > R2) continue;
            if (hashFloat('rail', id, k, slot >> 3) >= railP * per) continue;
            nRail++;
            want(`r${id}:${k}:${slot >> 3}`, () => {
              const u = hashFloat('rail-k', id, k, slot >> 3);
              const kind = u < this.demand.tourists[zn] * 0.8 ? KIND.TOURIST : u < 0.7 ? KIND.RESIDENT : KIND.STUDENT;
              return { type: WHY.RAIL, x, z, yaw: spots[k + 2] + (hashFloat('rail-y', id, k) - 0.5) * 0.6, kind, life: 90 + hashFloat('rail-l', id, k, slot) * 900 };
            });
          }
        }
        this.expectedFixed += nRail;
      }
      // benches: only when something draws them
      if (this.benches) {
        const garden = hour >= 9 && hour < 21 ? 0.7 : hour >= 21 || hour < 1 ? 0.35 : 0.03;
        const p = garden * Math.min(1.2, this.demand.sitting) * (this.weather.temp > 10 ? 1 : this.weather.temp > 0 ? 0.25 : 0.06) * (this.weather.rain > 0.1 ? 0.1 : 1);
        const props = this.ctx.world.props;
        if (typeof props.benches === 'function') {
          // the seats the props system draws (src/world/props.js): their own place, facing, length and height,
          // so the sitters sit on the drawn slats
          const ns = props.benches(this.cx, this.cz, Math.min(this.radius, BENCH_R), _seats);
          const pOcc = p * Math.min(1, dens * 1.5);
          for (let k = 0; k < ns; k++) {
            const s = _seats[k];
            const ix = Math.round(s.x * 10);
            const iz = Math.round(s.z * 10);
            if (hashFloat('bench', ix, iz, slot >> 3) >= pOcc) continue;
            // 1-2 people on a short bench, up to 3 on a long one, spread along it with room between
            const L = Math.max(0.9, s.length || 2);
            const n = 1 + Math.floor(hashFloat('bench-n', ix, iz, slot >> 3) * Math.min(2.2, L / 0.62 - 0.8));
            const span = Math.max(0, L - 0.62);
            const fx = s.fx;
            const fz = s.fz;
            const yaw = Math.atan2(fx, -fz);
            const sx = s.x;
            const sz = s.z;
            const sy = s.y;
            for (let m = 0; m < n; m++) {
              want(`b${ix}:${iz}:${m}`, () => {
                const j = (hashFloat('bench-o', ix, iz, m) - 0.5) * 0.16;
                const off = n === 1 ? (hashFloat('bench-1', ix, iz) - 0.5) * span * 0.7 : ((m + 0.5) / n - 0.5) * span + j;
                // the hips a little behind the middle of the seat (the sitter faces the front of the bench); the
                // bench runs along (-fz, fx)
                const x = sx - fx * 0.08 - fz * off;
                const z = sz - fz * 0.08 + fx * off;
                return { type: WHY.NONE, sit: true, x, z, yaw, seatY: sy, kind: hashFloat('bench-k', ix, iz, m) < 0.35 ? KIND.ELDERLY : KIND.RESIDENT, tile: null };
              });
            }
          }
        } else P.forEach(PLACE.BENCH, this.cx, this.cz, this.radius, (x, z, d, b, t, k) => {
          const occ = hashFloat('bench', t.key, k, slot >> 3) < p * Math.min(1, dens * 1.5);
          if (!occ) return;
          const n = 1 + Math.floor(hashFloat('bench-n', t.key, k, slot >> 3) * 2.2);
          for (let m = 0; m < n; m++) {
            want(`b${t.key}:${k}:${m}`, () => {
              const yaw = (d >= 0 ? d : 0) * DEG;
              const fx = Math.sin(yaw);
              const fz = -Math.cos(yaw);
              const off = (m - (n - 1) / 2) * 0.62;
              // the seat is a little behind the bench point (the sitter faces d)
              return { type: WHY.NONE, sit: true, x: x - fx * 0.12 + -fz * off, z: z - fz * 0.12 + fx * off, yaw, kind: hashFloat('bench-k', t.key, k, m) < 0.35 ? KIND.ELDERLY : KIND.RESIDENT, tile: t, bench: k, seat: m };
            });
          }
        });
      }
    }
    // squares: people standing, photographing, talking
    const sq = this.walk.squares;
    for (let i = 0; i < sq.length; i++) {
      const e = this._squareExp ? this._squareExp[i] : 0;
      const n = Math.floor(e);
      for (let m = 0; m < n; m++) {
        want(`q${i}:${m}:${slot >> 3}`, () => {
          const r = reseed(this._lookRng, seedFrom('square', i, m, slot >> 3));
          let ok = false;
          // a ring round the monument of the square (life.md 6.2: 80-150 round the Alexander Column), the rest
          // scattered
          const ring = this._squareLandmark(i);
          if (ring && r.next() < 0.22) {
            for (let t = 0; t < 4 && !ok; t++) {
              const a = r.next() * Math.PI * 2;
              const rr = 15 + r.next() * r.next() * 22;
              _pt.x = ring.x + Math.cos(a) * rr;
              _pt.z = ring.z + Math.sin(a) * rr;
              ok = this.walk.inSquare(i, _pt.x, _pt.z) && (!this.places || this.places.blockedAt(_pt.x, _pt.z) === BLOCK.FREE);
            }
          }
          for (let t = 0; t < 4 && !ok; t++) {
            this.walk.randomPoint(i, () => r.next(), _pt);
            ok = this.places ? !this.places.landmarkNear(_pt.x, _pt.z, 14) : true;
          }
          if (!ok) return null;
          const lm = this.places ? this.places.landmarkNear(_pt.x, _pt.z, 320) : null;
          const yaw = lm ? Math.atan2(lm.x - _pt.x, -(lm.z - _pt.z)) : r.next() * Math.PI * 2;
          const tourist = r.next() < this.demand.tourists[ZONE.SQUARE] * 1.3;
          return { type: WHY.SQUARE, x: _pt.x, z: _pt.z, yaw, kind: tourist ? KIND.TOURIST : r.next() < 0.15 ? KIND.STUDENT : KIND.RESIDENT, photo: tourist && r.next() < 0.45, life: 30 + r.next() * 200 };
        });
      }
    }
    // costumed pairs at the sights (life.md 6.5): in season 10-21 h, at weekends in winter
    const season = this.demand.month >= 4 && this.demand.month <= 8;
    if (P && hour >= 10 && hour < 21 && (season || this.demand.weekend) && this.weather.rain < 0.3) {
      for (const site of this._costumeSites) {
        const x = site.at[0];
        const z = -site.at[1];
        if (hyp(x - this.cx, z - this.cz) > this.radius + 30 || isBlocked(P.blockedAt(x, z))) continue;
        // side by side, the backs to the monument
        const yaw = Math.atan2(site.face[0], site.face[1]);
        const fx = Math.sin(yaw);
        const fz = -Math.cos(yaw);
        for (let m = 0; m < 2; m++) {
          const off = m === 0 ? -0.55 : 0.75;
          want(`costume:${site.id}:${m}`, () => ({ type: WHY.COSTUME, x: x - fz * off, z: z + fx * off, yaw: yaw + (m === 0 ? 0.25 : -0.25), kind: m === 0 ? KIND.PETER : KIND.CATHERINE }));
        }
        // "sometimes a hussar or a courtier in a wig" (life.md 6.5), beside "Peter I", a step back: who came today
        const third = hashFloat('costume-3', site.id, this.day);
        const tx = x + fz * 1.55 - fx * 0.3;
        const tz = z - fx * 1.55 - fz * 0.3;
        if (third < 0.55 && !isBlocked(P.blockedAt(tx, tz))) {
          const kind = third < 0.3 ? KIND.HUSSAR : KIND.COURTIER;
          want(`costume:${site.id}:2:${kind}`, () => ({ type: WHY.COSTUME, x: tx, z: tz, yaw: yaw + 0.4, kind }));
        }
      }
    }
    // the scenes of the street: musicians, artists, stalls, queues, weddings, terraces, the bridge watchers
    if (P && this.scenes) this.expectedFixed += this.scenes.want(want, dens);
    // spots no longer wanted: their people leave (walk off) or, when far, simply go
    let wantedN = 0;
    for (const f of list) {
      if (f.wanted) wantedN++;
      if (!f.wanted && f.agent >= 0) {
        const i = f.agent;
        if (f.hold) {
          // someone in a costume or at work (a musician, a bride, a vendor) goes only when nobody looks
          if (!this.visible(this.x[i], this.y[i], this.z[i])) this.release(i);
          continue;
        }
        f.agent = NONE;
        this.fixedId[i] = NONE;
        if (this.mode[i] === MODE.IDLE || this.mode[i] === MODE.SIT) this.timer[i] = Math.min(this.timer[i], 0.5 + rng.next() * 6);
      }
    }
    // forget spots that are far and unwanted
    if (list.length > 4 * wantedN + 200) {
      const keep = [];
      this.fixed.clear();
      for (const f of list) {
        if (f.wanted || f.agent >= 0) {
          f.id = keep.length;
          if (f.agent >= 0) this.fixedId[f.agent] = f.id;
          keep.push(f);
          this.fixed.set(f.key, f);
        }
      }
      this._fixedList = keep;
    }
    this._fixedN = wantedN;
    let open = 0;
    for (const f of this._fixedList) if (f.wanted && f.agent < 0) open++;
    this._fixedOpen = open;
    if (this.scenes) {
      this.scenes.collect(this._fixedList);
      this._setGhosts();
    }
  }

  /** The things of the scenes that stand in the way, as standing neighbours of the grid (never drawn). */
  _setGhosts() {
    const S = this.scenes;
    const n = S ? Math.min(S.ghostN, GHOST_MAX) : 0;
    const c = this.cap;
    for (let k = 0; k < n; k++) {
      this.x[c + k] = S.ghosts[k * 2];
      this.z[c + k] = S.ghosts[k * 2 + 1];
      this.mode[c + k] = MODE.IDLE;
    }
    for (let k = n; k < this.nGhost; k++) this.mode[c + k] = MODE.FREE;
    this.nGhost = n;
  }

  /**
   * The share of the railing and parapet spots taken at this hour and weather (life.md 6.5, "people sitting",
   * whose numbers are for a warm summer evening).
   */
  _railShare(hour) {
    const W = this.weather;
    if (W.rain > 0.1 || W.snow > 0.1) return 0;
    const warm = W.temp >= 18 ? 1 : W.temp >= 12 ? 0.6 : W.temp >= 6 ? 0.15 : 0;
    if (warm === 0) return 0;
    const white = this.demand.month === 5 || this.demand.month === 6; // the White Nights
    const h = hour < 5 ? hour + 24 : hour;
    const t = h >= 18 && h < 23 ? 1 : h >= 23 && h < 26 ? (white ? 0.9 : 0.4) : h >= 12 && h < 18 ? 0.35 : h >= 9 && h < 12 ? 0.12 : white ? 0.3 : 0.02;
    return warm * t;
  }

  /**
   * Places along a lane where someone can lean on the railing (every 5 m where the free ground of the lane
   * runs to the water within 7 m): `back` metres in from the water's edge, facing the water. Measured once
   * per lane; undefined while its tiles are not read.
   * @returns {Float32Array|null|undefined} [x, z, yaw] per place (NaN where there is none)
   */
  _railSpots(id, back) {
    // (fishermen stand closer to the edge than those who lean: a place per distance)
    const key = id * 32 + Math.round(back * 20);
    let out = this._railCache.get(key);
    if (out !== undefined) return out;
    if (this._railCache.size > 4000) this._railCache.clear(); // a long walk: forget the far ones
    const P = this.places;
    const e = (id / 3) | 0;
    const len = this.g.edgeLen[e];
    const n = Math.floor(len / 5);
    out = null;
    if (n >= 1 && P && typeof P.blockedAt === 'function') {
      const wd0 = id << 1;
      const spots = new Float32Array(n * 3).fill(NaN);
      let any = false;
      for (let k = 0; k < n; k++) {
        this.walk.sample(wd0, ((k + 0.5) * len) / n, 0, _sample, 0);
        const x = _sample.x;
        const z = _sample.z;
        const b0 = P.blockedAt(x, z);
        if (b0 === BLOCK.UNKNOWN) return undefined;
        if (b0 === BLOCK.WATER || b0 === BLOCK.BUILDING) continue; // a bridge, a passage
        for (let sg = -1; sg <= 1 && !(spots[k * 3] === spots[k * 3]); sg += 2) {
          const dx = -_sample.hz * sg;
          const dz = _sample.hx * sg;
          let hit = -1;
          for (let d = 0.4; d <= 7.01; d += 0.4) {
            const b = P.blockedAt(x + dx * d, z + dz * d);
            if (b === BLOCK.UNKNOWN) return undefined;
            if (b === BLOCK.WATER) hit = d;
            if (b !== BLOCK.FREE) break;
          }
          if (hit < 0) continue;
          // the water's edge to a few centimetres
          let a0 = hit - 0.4;
          let a1 = hit;
          for (let it = 0; it < 4; it++) {
            const m = (a0 + a1) / 2;
            if (P.blockedAt(x + dx * m, z + dz * m) === BLOCK.WATER) a1 = m;
            else a0 = m;
          }
          const d = a0 - back;
          const px = x + dx * d;
          const pz = z + dz * d;
          if (P.blockedAt(px, pz) !== BLOCK.FREE) continue;
          spots[k * 3] = px;
          spots[k * 3 + 1] = pz;
          spots[k * 3 + 2] = Math.atan2(dx, -dz);
          any = true;
        }
      }
      if (any) out = spots;
    }
    this._railCache.set(key, out);
    return out;
  }

  /**
   * People per 1 000 m² a pedestrian square holds at the peak (life.md 6.2); the far specks use it too.
   * @param {number} i index into `walk.squares` @returns {number}
   */
  squarePer(i) {
    const sq = this.walk.squares[i];
    const name = ((sq && sq.name) || '').toLowerCase();
    const lm = this._squareLandmark(i);
    return squarePeak(name, lm);
  }

  /**
   * The landmark standing on square `i` that makes it busy (`people.squareLandmarks`), or null: it goes to every square of
   * more than 4 000 m² round it (Palace Square is an outer ring and a central circle round the Column; the
   * monument itself stands in a hole, its fence).
   */
  _squareLandmark(i) {
    const sq = this.walk.squares;
    if (!this._sqLm || this._sqLm.length !== sq.length) {
      this._sqLm = new Array(sq.length).fill(null);
      const P = this.places;
      for (const l of (P && P.landmarks) || []) {
        if (!theCity().people.squareLandmarks[l.id]) continue;
        for (let k = 0; k < sq.length; k++) {
          const b = sq[k].bbox;
          if (sq[k].area < 4000 || l.x < b[0] || l.x > b[2] || l.z < b[1] || l.z > b[3]) continue;
          this._sqLm[k] = l;
        }
      }
    }
    return this._sqLm[i];
  }

  /** Fill the fixed spots that have nobody, where it cannot be seen. */
  _fillFixed(initial, budget) {
    let made = 0;
    for (const f of this._fixedList) {
      if (made >= budget) break;
      if (!f.wanted || f.agent >= 0) continue;
      if (this.nFree < 8 || this.count >= this.maxAgents + 30) break;
      const dx = f.x - this.cx;
      const dz = f.z - this.cz;
      if (dx * dx + dz * dz > this.radius * this.radius) continue;
      const ex = f.x - this.px;
      const ez = f.z - this.pz;
      if (ex * ex + ez * ez < (f.hold ? HOLD_CLEAR2 : FIXED_CLEAR2)) continue;
      const y = this._heightAt(f.x, f.z);
      // nobody appears before the eyes: only out of view, far away (a few pixels, fading in like the walkers
      // at the edge), or in the first seconds after a jump while the place is still being read
      if (!initial && !(this._settle > 0) && this.visible(f.x, y, f.z)) {
        const vx = f.x - this.camX;
        const vz = f.z - this.camZ;
        const far = Math.max(90, this.drawDist - 30);
        if (vx * vx + vz * vz < far * far) continue;
      }
      const i = this._alloc();
      if (i < 0) break;
      const kind = f.kind !== undefined ? f.kind : f.role ? roleKind(f.role, hashFloat('role-kind', f.key)) : KIND.RESIDENT;
      this._dress(i, kind, seedFrom(f.key));
      if (f.role) {
        // a part that asks for a man or a woman: dress again until it is one
        const fem = f.female !== undefined ? f.female : roleFemale(f.role, hashFloat('role-sex', f.key));
        if (fem !== undefined) for (let t = 1; t < 10 && this.rec[i * STRIDE + L.FEM] > 0.5 !== fem; t++) this._dress(i, kind, seedFrom(f.key, t));
      }
      this.x[i] = f.x;
      this.z[i] = f.z;
      this.y[i] = y;
      if (f.seatY !== undefined) {
        // on a drawn seat: the figure's ground is set so that its hips (render.js: 0.45 m and a little more
        // for the tall, lower for children) come 8-9 cm over the slats
        const o = i * STRIDE;
        const kH = this.rec[o + L.H] / 1.75;
        this.y[i] = f.seatY + 0.085 * kH - (0.45 * (1 - 0.15 * this.rec[o + L.CHILD]) + 0.06 * kH);
      }
      this.yaw[i] = -f.yaw;
      this.tyaw[i] = -f.yaw;
      this.hx[i] = Math.sin(f.yaw);
      this.hz[i] = -Math.cos(f.yaw);
      this.fixedId[i] = f.id;
      f.agent = i;
      this.why[i] = f.type;
      this.timer[i] = f.life ? f.life : 1e9;
      if (f.role) {
        // a figure of a scene: its clothes, what its hands do and the pose of its body (roles.js)
        const res = applyRole(this.rec, i * STRIDE, f.role, reseed(this._lookRng, seedFrom('role', f.key)), { temp: this.weather.temp, seat: f.seat, sitting: f.sitting, variant: f.variant });
        this.role[i] = f.role;
        this.pin[i] = 1;
        this.act[i] = res.act;
        if (f.hold) this.umb[i] = -1;
        if (f.y !== undefined) this.y[i] = f.y;
        if (res.sit && !(res.act > 0)) {
          this.mode[i] = MODE.SIT;
          this.sit[i] = 1;
          this.seatTile[i] = null;
        } else this.mode[i] = MODE.IDLE;
        this.arms[i] = res.arms;
      } else if (f.sit) {
        this.mode[i] = MODE.SIT;
        this.sit[i] = 1;
        this.seatTile[i] = f.tile;
        if (f.tile) {
          this.seat[i] = (f.bench << 2) | f.seat;
          this.places.takeSeat(f.tile, f.bench, f.seat);
        }
        this.arms[i] = this.kind[i] === KIND.ELDERLY ? ARM.HANG + 16 * ARM.HANG : this.rng.next() < 0.4 ? ARM.PHONE + 16 * ARM.HANG : ARM.HANG + 16 * ARM.HANG;
      } else {
        this.mode[i] = MODE.IDLE;
        let arms = this.armsWalk[i];
        if (f.photo) arms = ARM.PHOTO + 16 * ARM.PHOTO;
        else if ((arms & 15) === ARM.SWING) arms = this.rng.next() < 0.3 ? ARM.PHONE : this.rng.next() < 0.3 ? ARM.CROSSED + 16 * ARM.CROSSED : ARM.HANG + 16 * ARM.HANG;
        if (f.type === WHY.COSTUME) arms = this.armsWalk[i];
        // (of those who stand and talk, half speak with a hand)
        else if (f.type === WHY.TALK && (arms & 15) !== ARM.PHONE && (this.rec[i * STRIDE + L.SEED] * 23.7) % 1 < 0.5) arms = ARM.GESTURE + (arms & ~15);
        else if (f.type === WHY.LEAFLET) arms = ARM.HOLD + 16 * ARM.HANG; // a leaflet held out
        else if (f.type === WHY.SMOKE) arms = (this.rng.next() < 0.6 ? ARM.CUP : ARM.PHONE) + 16 * (this.rng.next() < 0.5 ? ARM.CROSSED : ARM.POCKETS);
        else if (f.type === WHY.RAIL) {
          // elbows on the rail, a phone held over the water, hands in pockets
          const u = this.rng.next();
          arms = u < 0.45 ? ARM.CROSSED + 16 * ARM.CROSSED : u < 0.65 ? ARM.PHONE + 16 * ARM.HANG : u < 0.75 && this.kind[i] === KIND.TOURIST ? ARM.PHOTO + 16 * ARM.PHOTO : ARM.POCKETS + 16 * ARM.POCKETS;
        }
        this.arms[i] = arms;
      }
      made++;
      this.spawned++;
    }
    return made;
  }

  /* ------------------------------------------------------------------------------------------- routes */

  /** A cursor reached the end of its lane with nothing chosen. */
  _ahead(c) {
    const i = c._agent;
    this._chooseNext(i, c);
  }

  /** Choose where agent `i` goes at the end of its lane. */
  _chooseNext(i, c) {
    const w = this.walk;
    const rng = this.rng;
    const ld = this.leader[i];
    if (ld >= 0) {
      // a follower takes the leader's way, and waits for the leader to choose
      const lc = this.cursors[ld];
      if (lc.wd === c.wd) {
        if (lc.next >= 0) c.setNext(lc.next, lc.via);
        return;
      }
      if (this._prevWd[ld] === c.wd && c.setNext(lc.wd, 0)) return;
      this.leader[i] = NONE; // lost: walk on alone
    }
    if (this.plan[i] >= 0 && this.planFrom[i] === c.wd) {
      if (c.setNext(this.plan[i], 0)) return;
    }
    const node = w.endNode(c.wd);
    // desire lines: straight across a square to another of its gates
    const sqs = w.gateSquares.get(node);
    if (sqs && rng.next() < 0.6) {
      const sq = w.squares[sqs[Math.floor(rng.next() * sqs.length)]];
      const gates = sq.gates;
      if (gates.length > 1) {
        const gnode = gates[Math.floor(rng.next() * gates.length)];
        if (gnode !== node) {
          const out = this._outLane(gnode, rng.next());
          if (out >= 0 && this._laneOf[out >> 1] >= 0 && c.setNext(out, 1)) return;
        }
      }
    }
    _opts.cx = this.cx;
    _opts.cz = this.cz;
    _opts.radius = this.radius * 0.85;
    _opts.crossing = 1;
    // two candidates; the busier lane wins more often, so the crowd stays on the busy streets (rule 25)
    const a = w.nextRandom(c.wd, rng.next(), _opts);
    let b = w.nextRandom(c.wd, rng.next(), _opts);
    let pick = a;
    // (off a busy pavement nobody turns into an empty yard because the dice fell on it twice: a tenth of the stream
    // of the Griboyedov Canal went in and out of the drives of its houses)
    if (a === b && a !== (c.wd ^ 1)) {
      const here = this._laneDensity(c.wd);
      for (let k = 0; k < 3 && b === a && this._laneDensity(a) < QUIET_TURN * here; k++) b = w.nextRandom(c.wd, rng.next(), _opts);
    }
    if (a !== b) {
      const da = this._laneDensity(a);
      const db = this._laneDensity(b);
      pick = rng.next() * (da + db) < da ? a : b;
    }
    // never into a house nor down the middle of an avenue: rather turn back
    if (pick >= 0 && this._indoor(pick)) {
      pick = pick === a ? b : a;
      for (let k = 0; k < 6 && pick >= 0 && this._indoor(pick); k++) pick = w.nextRandom(c.wd, rng.next(), _opts);
      if (pick < 0 || this._indoor(pick)) return;
    }
    if (pick === (c.wd ^ 1)) return; // a dead end: turn back (EV_HELD)
    if (!c.setNext(pick, 0) && pick !== a && !this._indoor(a)) c.setNext(a, 0);
  }

  /** Does the walk lane `wd` run inside a building? */
  _indoor(wd) {
    const e = Math.floor((wd >> 1) / 3);
    this.zoneOf(e);
    return this.edgeIndoor[e] === 1 || this.median(wd >> 1);
  }

  /**
   * Is the walk lane `id` a pavement that does not exist: the inner side of a street of two one-way roads (the
   * navigation gives every side with free ground a pavement, and Liteyny's tram bed is free ground: people
   * strolled down the middle of the avenue among the cars), a line with nothing but carriageway round it, or the
   * mapped footway once more (`_twin`)?
   * @param {number} id edge * 3 + side
   */
  median(id) {
    if (this.laneRoomOk[id] === 3) return true;
    const known = this.laneMedian[id];
    if (known) return known === 2;
    this.laneMedian[id] = 1;
    const e = (id / 3) | 0;
    if (id === e * 3) return false;
    const g = this.g;
    if (this._twin(id)) {
      this.laneMedian[id] = 2;
      return true;
    }
    // one way only
    if (((g.deFlags[e * 2] ^ g.deFlags[e * 2 + 1]) & DE.DRIVE) === 0) return false;
    const name = g.nameOf(e);
    if (!name) return false;
    const wd = id << 1;
    const off = this.walk.offset(wd);
    const out = off > 0 ? 1 : -1;
    const s = g.edgeLen[e] * 0.5;
    for (let d = 2; Math.abs(off) + d <= MEDIAN_REACH; d += 3) {
      this.walk.sample(wd, s, out * d, _sample, 0);
      const e2 = g.nearest(_sample.x, _sample.z, 6, _hit, 1);
      if (e2 < 0 || e2 === e || g.nameOf(e2) !== name || _hit.dist > 3) continue;
      if (((g.deFlags[e2 * 2] ^ g.deFlags[e2 * 2 + 1]) & DE.DRIVE) === 0) continue;
      this.laneMedian[id] = 2;
      return true;
    }
    return false;
  }

  /**
   * Is the pavement `id` of a street a second line along a footway that is mapped on its own? The navigation gives a
   * street its pavements unless the map says they are drawn apart, and the short pieces between a bridge and a
   * junction often do not say so: people walked over the mouth of the canal embankment beside the crossing.
   */
  _twin(id) {
    const g = this.g;
    const e = (id / 3) | 0;
    const len = g.edgeLen[e];
    if (len > TWIN_LENGTH) return false;
    for (let k = 1; k <= 3; k++) {
      this.walk.sample(id << 1, (len * k) / 4, 0, _sample, 0);
      const { x, z, hx, hz } = _sample;
      let found = false;
      const n = Math.min(_twins.length, g.edgesInRadius(x, z, TWIN_REACH, _twins, 2));
      for (let q = 0; q < n && !found; q++) {
        const e2 = _twins[q];
        if (e2 === e || (g.edgeFlags[e2] & EDGE.WALK) === 0 || ((g.deFlags[e2 * 2] | g.deFlags[e2 * 2 + 1]) & DE.DRIVE) !== 0) continue;
        found = Math.abs(g.deDirX[e2 * 2] * hx + g.deDirZ[e2 * 2] * hz) > 0.85;
      }
      if (!found) return false;
    }
    return true;
  }

  _laneDensity(wd) {
    const ln = this._laneOf[wd >> 1];
    if (ln < 0) return this.edgeIndoor[Math.floor((wd >> 1) / 3)] ? 0.001 : 0.05;
    const len = Math.max(5, this.walk.length(wd));
    return 0.02 + (this.laneExp[ln] / len) * 100;
  }

  /** A walk lane that leaves `node` (random), -1 when none. */
  _outLane(node, u) {
    const g = this.g;
    const a0 = g.nodeAdj0[node];
    const n = g.nodeAdj0[node + 1] - a0;
    if (n <= 0) return NONE;
    const k0 = Math.floor(u * n);
    for (let k = 0; k < n; k++) {
      const o = g.adj[a0 + ((k0 + k) % n)];
      const e = o >> 1;
      if (g.edgeFlags[e] & EDGE.CROSSING) continue;
      for (let side = 0; side < 3; side++) if (this.walk.walkable(e, side) && !this.median(e * 3 + side)) return walkLane(e, side, o & 1);
    }
    return NONE;
  }

  /* ------------------------------------------------------------------------------------------- update */

  /**
   * One step of the simulation.
   * @param {number} dt seconds
   */
  update(dt) {
    if (!this.nav) {
      const nav = this.ctx.world && this.ctx.world.nav;
      if (!nav || nav.empty) return;
      this._bindNav(nav);
    }
    if (!(dt > 0)) return;
    dt = Math.min(dt, 0.1);
    this._time += dt;
    this._frame++;
    this._leap(dt);
    // parked cars (traffic is optional and may load later): walkers step round them
    const tr = this.ctx.world && this.ctx.world.traffic;
    this._park = tr && typeof tr.parkedAt === 'function' ? tr : null;
    this._readSettings();
    this._readCamera();
    const pl = this.ctx.player;
    const pp = pl && pl.position;
    if (pp) {
      const vx = (pp.x - this.px) / dt;
      const vz = (pp.z - this.pz) / dt;
      this.pv = this._hasPlayer ? Math.min(10, hyp(vx, vz)) : 0;
      this.px = pp.x;
      this.pz = pp.z;
      this._hasPlayer = !(pp.y > (this._heightAt(pp.x, pp.z) || 0) + 4); // flying: not an obstacle
    } else if (this._hasCam) {
      this.px = this.camX;
      this.pz = this.camZ;
      this._hasPlayer = false;
    }
    const centreX = pp ? pp.x : this.camX;
    const centreZ = pp ? pp.z : this.camZ;
    // the clock and the lanes
    if (this._time - this._clockAt > 5 || this._clockAt < 0) {
      this._clockAt = this._time;
      this._readClock();
      this._readDraw();
      this._rebuildAt = -1;
    }
    const moved = hyp(centreX - this.cx, centreZ - this.cz);
    if (this._rebuildAt < 0 || moved > 20 || this._time - this._rebuildAt > 6 || (this.places && this.places.version !== this._placesVersion)) {
      // a jump further than the radius is a teleport: start afresh
      if (moved > this.radius && !this._fresh) this.reset();
      this.cx = centreX;
      this.cz = centreZ;
      this._rebuildAt = this._time;
      // tiles still arriving after a jump: the people of their fixed places may appear in view a little longer
      if (this.places && this.places.version !== this._placesVersion && this._time - this._freshAt < 25) this._settle = Math.max(this._settle, 2.5);
      this._placesVersion = this.places ? this.places.version : 0;
      this._rebuildLanes();
      this._rebuildFixed();
    }
    // spawn
    const initial = this._fresh;
    if (initial && !this._groundReady(centreX, centreZ)) {
      // wait for the tiles round a jump: then fill at once
    } else if (initial) {
      // the people of the fixed spots first (a busy street alone would take every place under the limit and
      // leave the stalls without vendors), then the walkers
      this._fillFixed(true, 1e9);
      let guard = 0;
      while (this.count < this.expected + this.expectedFixed && this.count < this.maxAgents && guard++ < 4000) {
        if (this._spawnOne(true) === 0 && guard > 200) break;
      }
      this._fresh = false;
      // let them spread out a little: no lock-step at the start
      for (let i = 0; i < this.cap; i++) if (this.mode[i] === MODE.WALK) this.think[i] = this.rng.next() * 2;
    } else {
      let budget = 4;
      const want = this.expected * 0.97;
      let walkers = 0;
      for (let q = 0; q < this.nLanes; q++) walkers += this.laneCnt[q];
      // (room is kept for the fixed spots that wait for somebody out of sight)
      const room = this.maxAgents - Math.min(this._fixedOpen, this.maxAgents * 0.4);
      while (budget-- > 0 && walkers < want && this.count < room) {
        const n = this._spawnOne(false);
        if (n === 0) break;
        walkers += n;
      }
      if (this._settle > 0) {
        this._settle -= dt;
        this._fixedOpen -= this._fillFixed(false, 40);
      } else if ((this._frame & 7) === 0) this._fixedOpen -= this._fillFixed(false, 6);
    }
    this._buildGrid();
    this._simulate(dt);
    if (this.dogs) this.dogs.update(dt);
    if (this.scenes) this.scenes.feast.move(dt);
    if (this.scenes && this._frame % 15 === 0) this.scenes.shuffle();
    if (this._frame % 30 === 0) this._despawnSurplus();
    this._sound(dt);
  }

  /** Is anybody within `r` (< 3 m) of a point (from the grid of the last frame)? */
  _occupied(x, z, r) {
    const n = this._gn;
    if (!n) return false;
    const ci = Math.floor((x - this._gx0) / CELL);
    const cj = Math.floor((z - this._gz0) / CELL);
    for (let b = cj - 1; b <= cj + 1; b++) {
      if (b < 0 || b >= n) continue;
      for (let a = ci - 1; a <= ci + 1; a++) {
        if (a < 0 || a >= n) continue;
        for (let j = this._head[b * n + a]; j >= 0; j = this._next[j]) {
          const dx = this.x[j] - x;
          const dz = this.z[j] - z;
          if (dx * dx + dz * dz < r * r) return true;
        }
      }
    }
    return false;
  }

  /** Is anyone but `i` and its own group within `r` of it? */
  _crowded(i, r) {
    const n = this._gn;
    if (!n) return false;
    const x = this.x[i];
    const z = this.z[i];
    const ci = Math.floor((x - this._gx0) / CELL);
    const cj = Math.floor((z - this._gz0) / CELL);
    for (let b = cj - 1; b <= cj + 1; b++) {
      if (b < 0 || b >= n) continue;
      for (let a = ci - 1; a <= ci + 1; a++) {
        if (a < 0 || a >= n) continue;
        for (let j = this._head[b * n + a]; j >= 0; j = this._next[j]) {
          if (j === i || this.leader[j] === i) continue;
          const dx = this.x[j] - x;
          const dz = this.z[j] - z;
          if (dx * dx + dz * dz < r * r) return true;
        }
      }
    }
    return false;
  }

  _buildGrid() {
    const R = this.radius + 40;
    const n = Math.ceil((2 * R) / CELL);
    if (this._gn !== n) {
      this._gn = n;
      this._head = new Int32Array(n * n);
    }
    this._gx0 = this.cx - R;
    this._gz0 = this.cz - R;
    const head = this._head;
    head.fill(NONE);
    const next = this._next;
    for (let i = 0, N = this.cap + this.nGhost; i < N; i++) {
      if (this.mode[i] === MODE.FREE) continue;
      const ci = Math.floor((this.x[i] - this._gx0) / CELL);
      const cj = Math.floor((this.z[i] - this._gz0) / CELL);
      if (ci < 0 || cj < 0 || ci >= n || cj >= n) {
        next[i] = NONE;
        continue;
      }
      const c = cj * n + ci;
      next[i] = head[c];
      head[c] = i;
    }
  }

  _simulate(dt) {
    const N = this.cap;
    const st = this.statsN;
    st.walk = st.stand = st.sit = st.idle = st.cross = st.wait = 0;
    const R2 = (this.radius + 25) * (this.radius + 25);
    const viewX = this._hasCam ? this.camX : this.px;
    const viewZ = this._hasCam ? this.camZ : this.pz;
    // (feet are planned for the two levels near the camera, and a little beyond, so that they are in step when a person comes nearer)
    // (on every preset that is all of them: 35 to 85 m; a hand-set greater distance leaves the furthest of them the plain walk of the phase)
    const feet2 = Math.min((this.lodMid || 60) + 6, 96) ** 2;
    for (let i = 0; i < N; i++) {
      const m = this.mode[i];
      if (m === MODE.FREE) continue;
      // far away: gone (beyond the draw distance, so nobody sees it)
      const dx = this.x[i] - this.cx;
      const dz = this.z[i] - this.cz;
      if (dx * dx + dz * dz > R2) {
        this.release(i);
        continue;
      }
      // beyond 80 m people move every other frame (a step of 5 cm is far below a pixel there)
      const fx = this.x[i] - viewX;
      const fz = this.z[i] - viewZ;
      const far = fx * fx + fz * fz > FAR2;
      const skip = far && ((this._frame + i) & 1) !== 0;
      const dtI = far ? dt * 2 : dt;
      if (!skip) {
        // people closer than shoulder to shoulder drift apart (a few centimetres a second)
        if (m !== MODE.SIT && (this._frame + i) % 4 === 0) this._separate(i, dt * 4);
        if (m === MODE.WALK) this._walk(i, dtI);
        else if (m === MODE.STAND) this._stand(i, dtI);
        else if (m === MODE.SIT || m === MODE.IDLE) this._still(i, dtI);
        else if (m === MODE.JOIN || m === MODE.LEAVE) this._straight(i, dtI);
      }
      const m2 = this.mode[i];
      if (m2 === MODE.WALK) {
        st.walk++;
        if (this.cursors[i].onStep && this.key1[i] >= 0) st.cross++;
        if (this.waitKey[i] >= 0) st.wait++;
      } else if (m2 === MODE.STAND) st.stand++;
      else if (m2 === MODE.SIT) st.sit++;
      else if (m2 !== MODE.FREE) st.idle++;
      // the gait
      if (m2 !== MODE.FREE && !skip) {
        const v = this.v[i];
        const o = i * STRIDE;
        // (near the camera the feet are put down in the world, step by step, and what the body really does moves them: gait.js Steps; further
        // off the walk is a function of the phase)
        if (!far && fx * fx + fz * fz < feet2 && m2 !== MODE.SIT && this.act[i] !== ACT.BIKE && this.act[i] !== ACT.SCOOTER) {
          const yw = this.yaw[i];
          this.phase[i] = this.steps.advance(i, this.phase[i], dtI, this.x[i], this.y[i], this.z[i], yw, this.rec, o, -Math.sin(yw) * v, -Math.cos(yw) * v, this.stepK);
        } else {
          if (this.steps.ready[i]) this.steps.reset(i);
          if (v > 0.01) this.phase[i] = (this.phase[i] + (dtI * v) / strideOf(this.rec[o + L.H], v, this.rec[o + L.SEED], this.rec[o + L.OLD], this.rec[o + L.CHILD], this.stepK)) % 1;
        }
        // head: the eyes are caught by the player who comes close, by the sight, by a shop window; else the thoughts wander.
        // (Not those who read a phone, play or paint. A glance at the player lasts a moment and not everyone gives one, but
        // nobody ignores a person who stands within two steps before them.)
        let ht = this.headT[i];
        let rate = 2.5;
        if (this.act[i] === 0 && (this.arms[i] & 15) !== ARM.PHONE) {
          let lx = 0;
          let lz = 0;
          let on = 0;
          if (this._hasPlayer) {
            const dx = this.px - this.x[i];
            const dz = this.pz - this.z[i];
            const d2 = dx * dx + dz * dz;
            if (d2 < GLANCE_FAR2 && d2 > 0.04 && (d2 < GLANCE_SURE2 || hash01(i * 7919 + this.gen[i], Math.floor(this._time * 0.6 + i * 0.37)) < (d2 < 12 ? 0.45 : 0.22))) {
              lx = dx;
              lz = dz;
              on = 2;
            }
          }
          if (on === 0 && m2 === MODE.WALK && this.lookK[i] === 1) {
            lx = this.lookX[i] - this.x[i];
            lz = this.lookZ[i] - this.z[i];
            on = 1;
          }
          if (on !== 0) {
            const rel = headTurn(lx, lz, this.yaw[i]);
            if (rel === rel) {
              ht = rel;
              rate = on === 2 ? 5 : 3;
            }
          }
        }
        this.head[i] += (ht - this.head[i]) * Math.min(1, dtI * rate);
      }
    }
  }

  /** Push agent `i` away from anyone closer than 0.55 m (sideways on its lane, freely when standing loose). */
  _separate(i, dt) {
    const n = this._gn;
    if (!n || this.pin[i]) return;
    // whose dog has met another stands their ground: a push would take them over the lead
    if (this.mode[i] === MODE.STAND && this.why[i] === WHY.DOG) return;
    const xi = this.x[i];
    const zi = this.z[i];
    const ci = Math.floor((xi - this._gx0) / CELL);
    const cj = Math.floor((zi - this._gz0) / CELL);
    let px = 0;
    let pz = 0;
    for (let b = cj - 1; b <= cj + 1; b++) {
      if (b < 0 || b >= n) continue;
      for (let a = ci - 1; a <= ci + 1; a++) {
        if (a < 0 || a >= n) continue;
        for (let j = this._head[b * n + a]; j >= 0; j = this._next[j]) {
          if (j === i) continue;
          const dx = xi - this.x[j];
          const dz = zi - this.z[j];
          const d2 = dx * dx + dz * dz;
          if (d2 > 0.3025) continue;
          const d = Math.sqrt(d2);
          const k = (0.55 - d) / (d > 1e-3 ? d : 1);
          px += (d > 1e-3 ? dx : (i & 1) - 0.5) * k;
          pz += (d > 1e-3 ? dz : ((i >> 1) & 1) - 0.5) * k;
        }
      }
    }
    // the player's personal space (a little wider than shoulder to shoulder): people move off, never stay in it
    if (this._hasPlayer) {
      const dx = xi - this.px;
      const dz = zi - this.pz;
      const d2 = dx * dx + dz * dz;
      const ps = this.umb[i] >= 0 ? PLAYER_SPACE + UMB_SPACE : PLAYER_SPACE;
      if (d2 < ps * ps) {
        const d = Math.sqrt(d2);
        const k = (ps - d) / (d > 1e-3 ? d : 1);
        px += (d > 1e-3 ? dx : (i & 1) - 0.5) * k;
        pz += (d > 1e-3 ? dz : ((i >> 1) & 1) - 0.5) * k;
      }
    }
    if (px === 0 && pz === 0) return;
    const m = this.mode[i];
    const lim = 0.35 * dt;
    if (m === MODE.IDLE || m === MODE.JOIN || m === MODE.LEAVE) {
      const l = hyp(px, pz);
      const k = Math.min(lim, l) / l;
      const nx = this.x[i] + px * k;
      const nz = this.z[i] + pz * k;
      // someone standing is not pushed off the pavement: into the canal over the railing, into a wall
      const P = this.places;
      if (m === MODE.IDLE && P) {
        const b = P.blockedAt(nx, nz);
        if (b !== BLOCK.FREE && b !== BLOCK.PASSAGE && b !== BLOCK.UNKNOWN && P.blockedAt(xi, zi) === BLOCK.FREE) return;
      }
      this.x[i] = nx;
      this.z[i] = nz;
      return;
    }
    const c = this.cursors[i];
    let dl = px * -this.hz[i] + pz * this.hx[i];
    if (c.onStep) {
      const nd = this.nudge[i] + (dl > lim ? lim : dl < -lim ? -lim : dl);
      const mx = Math.max(NUDGE, Math.abs(this.nudge[i])); // (further out only round a car)
      this.nudge[i] = nd > mx ? mx : nd < -mx ? -mx : nd;
      return;
    }
    const pl = hyp(px, pz);
    if (Math.abs(dl) < 0.5 * pl) {
      // one right behind the other: step aside, to the side with more room
      this._band(c.wd);
      dl += (c.lateral - this._lo > this._hi - c.lateral ? -0.8 : 0.8) * pl;
    }
    c.lateral = this._clampLat(c.wd, c.lateral + (dl > lim ? lim : dl < -lim ? -lim : dl), this.squeezeT[i] > 0 ? 0.5 : this.carHold[i] > 0 ? CAR_EXT : -1);
    if (m === MODE.WALK) {
      const sh = this.shift[i] + (dl > 0 ? Math.min(dl, 0.15) : Math.max(dl, -0.15));
      this.shift[i] = sh > 1.5 ? 1.5 : sh < -1.5 ? -1.5 : sh;
    }
  }

  /** Neighbours ahead: sets this.vCap[i] and returns the wanted lateral shift. */
  _avoid(i, lat, bLo, bHi, v) {
    const hx = this.hx[i];
    const hz = this.hz[i];
    const rx = -hz; // right of the heading
    const rz = hx;
    const xi = this.x[i];
    const zi = this.z[i];
    const look = 2.2 + v * 1.6;
    let vCap = 9;
    let shift = 0;
    let bestA = look;
    let obsC = 0; // the obstacle the sidestep goes round: its offset to our right, and how far ahead
    let obsA = -1;
    let crowd = 0;
    let lo = -9;
    let hi = 9;
    let capC = 0; // and how far to our right that one is
    let headOn = 0; // held up by: 1 somebody coming nose to nose, 2 somebody standing in the way
    const n = this._gn;
    const ci = Math.floor((xi - this._gx0) / CELL);
    const cj = Math.floor((zi - this._gz0) / CELL);
    const head = this._head;
    const next = this._next;
    const lead = this.leader[i];
    // how far to the side people pass one another: 0.8 m between their middles (shoulders well clear, arms
    // swinging) wherever the pavement gives it; the band's edges limit it on a narrow one
    const bw = bHi - bLo;
    const W = 0.76;
    const WL = W + 0.04;
    let byP = 0;
    let c2 = 99; // the oncoming person after the nearest one
    let a2 = 99;
    for (let b = cj - 1; b <= cj + 1; b++) {
      if (b < 0 || b >= n) continue;
      for (let a = ci - 1; a <= ci + 1; a++) {
        if (a < 0 || a >= n) continue;
        for (let j = head[b * n + a]; j >= 0; j = next[j]) {
          if (j === i) continue;
          const dx = this.x[j] - xi;
          const dz = this.z[j] - zi;
          const d2 = dx * dx + dz * dz;
          if (d2 > 9) continue;
          // leader and followers keep their formation (followers still avoid one another); one's own company
          // is not the crowd that slows the pace
          const mate = lead >= 0 && this.leader[j] === lead;
          if (j === lead || this.leader[j] === i) continue;
          if (!mate) crowd++;
          const ahead = dx * hx + dz * hz;
          const c = dx * rx + dz * rz;
          const dot = this.hx[j] * hx + this.hz[j] * hz;
          // walking level with us the same way: do not step sideways into them
          if (ahead > -0.6 && ahead < 0.6 && dot > 0.3) {
            if (c > 0.05 && c < 1.3 && c - WL < hi) hi = c - WL;
            else if (c < -0.05 && c > -1.3 && c + WL > lo) lo = c + WL;
          }
          if (ahead <= 0.05 || ahead > look) continue;
          if (c > W + 0.1 || c < -W - 0.1) continue;
          // in our way (the body's own width; one's company walks closer), not merely beside it
          const near = mate ? c < 0.5 && c > -0.5 : c < 0.64 && c > -0.64;
          const vj = this.mode[j] === MODE.WALK || this.mode[j] === MODE.JOIN ? this.v[j] : 0;
          if (dot > 0.3 && vj > 0.05) {
            if (!near) continue;
            // the same way: follow, or overtake on the left when there is room
            if (vj < v - 0.12 && ahead < 2.6 && lat - 0.75 > bLo + 0.2 && this.leader[i] < 0) {
              if (ahead < bestA) {
                bestA = ahead;
                shift = c - W - 0.1; // pass with them on the right
              }
            } else {
              const cap = vj + (ahead - (mate ? 0.7 : 0.9)) * 0.9;
              if (cap < vCap) vCap = cap;
            }
          } else if (dot < -0.3 && (vj > 0.05 || this.mode[j] === MODE.WALK)) {
            // oncoming: both keep right; nose to nose, slow down while stepping aside. Close up, each steps
            // away from the other (they see each other on the same side), never across the other's path
            if (ahead < bestA) {
              if (obsA >= 0) {
                c2 = obsC;
                a2 = obsA;
              }
              bestA = ahead;
              const right = ahead < 1.2 ? c < 0.08 : c < W * 0.5;
              shift = right ? c + W + 0.05 : c - W - 0.05;
              obsC = c;
              obsA = ahead;
            } else if (ahead < a2) {
              c2 = c;
              a2 = ahead;
            }
            // a path too narrow for two (under a metre between the walls): both step onto its edges in good time
            if (bw < 1.0 && ahead < 3.5 && this.squeezeT[i] < 1.5) this.squeezeT[i] = 1.5;
            if (ahead < 1.4 && c < 0.45 && c > -0.45) {
              const cap = (ahead - 0.55) * 1.2;
              if (cap < vCap) {
                vCap = cap;
                capC = c;
              }
              headOn = 1;
            }
          } else {
            // standing, sitting or crossing our way: go round (by the right when straight ahead), else wait;
            // closer by where the pavement leaves no more
            if (mate && !near) continue;
            let want = 0;
            let room = false;
            for (let pw = W + 0.1; pw > 0.6 && !room; pw -= 0.18) {
              want = c > 0.2 ? c - pw : c + pw;
              room = lat + want < bHi - 0.15 && lat + want > bLo + 0.15;
              if (!room) {
                want = c > 0.2 ? c + pw : c - pw;
                room = lat + want < bHi - 0.15 && lat + want > bLo + 0.15;
              }
            }
            if (room && ahead < bestA) {
              bestA = ahead;
              shift = want;
              obsC = c;
              obsA = ahead;
            }
            if (near && (!room || ahead < 0.8)) {
              const cap = (ahead - 0.6) * 1.2;
              if (cap < vCap) {
                vCap = cap;
                capC = c;
              }
              // (not one who waits at the kerb or in the flow ahead: nobody pushes to the front)
              if (headOn === 0 && this.mode[j] !== MODE.WALK) headOn = 2;
            }
          }
        }
      }
    }
    // the player is an obstacle: never walk through, never push
    if (this._hasPlayer) {
      const dx = this.px - xi;
      const dz = this.pz - zi;
      const ahead = dx * hx + dz * hz;
      if (ahead > 0 && ahead < look + 1) {
        const c = dx * rx + dz * rz;
        const u = this.umb[i] >= 0 ? UMB_SPACE : 0;
        const Wp = 0.7 + u;
        if (c < Wp && c > -Wp) {
          let want = c > 0 ? c - Wp - 0.05 : c + Wp + 0.05;
          let room = lat + want < bHi - 0.1 && lat + want > bLo + 0.1;
          if (!room) {
            want = c > 0 ? c + Wp + 0.05 : c - Wp - 0.05;
            room = lat + want < bHi - 0.1 && lat + want > bLo + 0.1;
          }
          if (room && ahead < bestA + 1) shift = want;
          if (!room || ahead < 1.0) {
            // stop short of the player's personal space (0.75 m); one who is already beside the player at a polite
            // distance (0.6 m and more to the side) goes on past slowly instead of freezing at their elbow
            const c2 = c * c;
            const r = 0.75 + u;
            const cap = c2 > (0.6 + u) * (0.6 + u) ? 0.5 : (ahead - Math.sqrt(r * r - c2)) * 1.2;
            if (cap < vCap) {
              vCap = cap;
              byP = 1;
            }
          }
        }
      }
    }
    // the next one coming would be met at the place stepped to: further out the same way while there is room
    if (a2 < 90 && obsA >= 0 && shift !== 0 && c2 - shift < W && shift - c2 < W) {
      const s2 = shift > obsC ? (c2 < shift ? c2 + W + 0.05 : shift) : c2 > shift ? c2 - W - 0.05 : shift;
      if (lat + s2 < bHi - 0.1 && lat + s2 > bLo + 0.1) shift = s2;
    }
    const sLo = lat + Math.min(0, lo);
    const sHi = lat + Math.max(0, hi);
    // the way round is shut by someone walking beside us: the other way, or wait
    if (obsA >= 0 && (lat + shift > sHi + 0.05 || lat + shift < sLo - 0.05)) {
      const alt = shift > 0 ? obsC - W - 0.1 : obsC + W + 0.1;
      const t = lat + alt;
      if (t <= sHi && t >= sLo && t < bHi - 0.15 && t > bLo + 0.15) shift = alt;
      else {
        const cap = (obsA - 0.6) * 1.2;
        if (cap < vCap) vCap = cap;
      }
    }
    // a dense crowd walks slower (Weidmann)
    if (crowd > 4) vCap = Math.min(vCap, this.vPref[i] * Math.max(0.72, 1 - 0.035 * (crowd - 4)));
    this.vCap[i] = vCap < 0 ? 0 : vCap;
    this.headOn[i] = headOn;
    this._capC = capC;
    this.byPlayer[i] = byP;
    this.sideLo[i] = sLo;
    this.sideHi[i] = sHi;
    return shift;
  }

  _walk(i, dt) {
    const c = this.cursors[i];
    const w = this.walk;
    const rng = this.rng;
    const occ = this.nav.occupancy;
    const sig = this.nav.signals;
    let target = this.vPref[i];
    // the leader of a group sets the pace and the way
    const ld = this.leader[i];
    if (ld >= 0) {
      if (this.mode[ld] === MODE.FREE || this.gen[ld] !== this.leaderGen[i]) {
        this.leader[i] = NONE;
      } else {
        const ddx = this.x[ld] - this.x[i];
        const ddz = this.z[ld] - this.z[i];
        const dist = hyp(ddx, ddz);
        // (the tail of a long column is far from its head by design)
        if (dist > 16 + this.back[i]) {
          this.leader[i] = NONE;
        } else {
          // abreast where the pavement is wide enough, else one behind the other
          let back = this.back[i];
          if (back < 0.5) {
            // squeezed together (a narrow pavement, a corner): fall into file behind the leader
            const sep = Math.abs(ddx * -this.hz[i] + ddz * this.hx[i]);
            if (sep < 0.45 || this.file[i] > 0) back = 0.95 * (this.side[i] > 0 ? 2 : 1);
          }
          const along = ddx * this.hx[i] + ddz * this.hz[i] - back;
          if (along > this.lag[ld]) this.lag[ld] = along;
          const lv = this.mode[ld] === MODE.WALK || this.mode[ld] === MODE.JOIN ? this.v[ld] : 0;
          target = Math.max(0, Math.min(this.vPref[i] + 0.4, lv + along * 0.9));
          if (lv < 0.05 && along < 0.4) target = 0;
          if (c.next < 0 && (c.toEnd() < 12 || c.wd !== this.cursors[ld].wd)) this._chooseNext(i, c);
          // stand with the leader
          if (this.mode[ld] === MODE.STAND && dist < 6 && this.v[i] < 0.15) {
            this._startStand(i, this.why[ld], 1e9, this.tx[ld], this.tz[ld]);
            this.timer[i] = this.timer[ld] + 0.3;
            return;
          }
        }
      }
    }
    // the one who leads waits for those who fall behind (a guide walks no faster than the group can follow)
    if (this.lag[i] > 0) {
      if (this.lag[i] > 2) target *= Math.max(0.4, 1 - (this.lag[i] - 2) * 0.3);
      this.lag[i] = Math.max(0, this.lag[i] - dt * 2.5);
    }
    // choose the next lane in good time
    if (c.next < 0 && !c.onStep && ld < 0 && (c.toEnd() < 15 || c.s > this.walk.first(c.wd) - 15)) this._chooseNext(i, c);
    // a crossing ahead: decide at the kerb
    let kerbCap = 9;
    // the group crosses together; one who lags behind a leader already out on the carriageway follows only while
    // the lights still let them (nobody steps out over Liteyny on red to catch up)
    if (ld >= 0 && !this.go[i] && (this.go[ld] || (this.key1[ld] >= 0 && (c.next < 0 || c.step.cross !== CROSS.SIGNAL || sig.pedestrian(c.step.key) !== WALK.STOP)))) this.go[i] = 1;
    if (c.next >= 0 && !c.onStep && !this.go[i]) {
      let cross = c.step.cross;
      let key = c.step.key;
      let key2 = c.step.key2;
      let width = c.step.width;
      // a mapped crossing (a footway over the carriageway) is decided before stepping onto it, on the pavement
      if (cross === CROSS.NONE && this.g.edgeFlags[wdEdge(c.next)] & EDGE.CROSSING && this._crossPlan(i, c.next)) {
        cross = _xs.cross;
        key = _xs.key;
        key2 = _xs.key2;
        width = _xs.width;
      }
      if (cross !== CROSS.NONE) {
        const toEnd = c.toEnd();
        if (toEnd < 1.6) {
          // (who stands in the middle of the carriageway already - between the two roadways of an avenue mapped
          // as a pair, where there is no island - does not wait there among the cars for the next green: on and
          // over; the last look at the cars at the edge still holds)
          if (
            this._mayCross(i, cross, key, key2, sig, occ, width) ||
            ((wdSide(c.wd) !== 0 || !((this.g.deFlags[wdEdge(c.wd) * 2] | this.g.deFlags[wdEdge(c.wd) * 2 + 1]) & DE.DRIVE)) && this._inRoad(this.x[i], this.z[i]))
          ) {
            this.go[i] = 1;
            if (this.waitKey[i] >= 0) occ.crossWait(this.waitKey[i], -1);
            this.waitKey[i] = NONE;
          } else {
            if (this.waitKey[i] < 0 && key >= 0) {
              occ.crossWait(key, 1);
              this.waitKey[i] = key;
            }
            kerbCap = Math.max(0, (toEnd - 0.05) * 1.5);
          }
        } else {
          kerbCap = Math.max(0.6, (toEnd - 0.05) * 1.5 + 0.3);
        }
      }
    }
    if (c.onStep && this.key1[i] >= 0) {
      // on the carriageway: hurry, more when the light runs out
      target *= 1.12;
      if (c.step.cross === CROSS.SIGNAL && sig.pedestrian(this.key1[i]) !== WALK.GO) target *= 1.25;
    }
    // neighbours (the far ones every third frame)
    const camD2 = (this.x[i] - this.camX) ** 2 + (this.z[i] - this.camZ) ** 2;
    if (c.onStep) {
      this._lo = -NUDGE - 0.2;
      this._hi = NUDGE + 0.2;
    } else this._band(c.wd);
    if (camD2 < 6400 || (this._frame + i) % 3 === 0) {
      // held up for a while on a narrow path: the edges of the path count too
      const sq = !c.onStep && this.squeezeT[i] > 0 ? 0.5 : 0;
      const cur = c.onStep ? this.nudge[i] : c.lateral;
      const want = this._avoid(i, cur, this._lo - sq, this._hi + sq, this.v[i]);
      // a follower walking abreast and held up by someone else: into file behind the leader for a while
      if (ld >= 0 && this.back[i] < 0.5 && this.vCap[i] < 0.6 && this.vCap[i] < target) this.file[i] = 4;
      // the lateral target: keep right, plus the sidestep, inside the pavement
      // (the sidestep is measured from where the person walks now, and kept as an offset from their own line:
      // taken from the line itself it stopped a third short, and people brushed shoulders)
      if (want !== 0) {
        const ref = c.onStep ? 0 : ld >= 0 ? this.cursors[ld].lateral + (this.file[i] > 0 ? 0 : this.side[i]) : this.baseLat[i];
        const sh = want + cur - ref;
        this.shift[i] = sh > 2.5 ? 2.5 : sh < -2.5 ? -2.5 : sh;
      } else this.shift[i] *= Math.max(0, 1 - dt * 0.6);
      if (want === 0 && Math.abs(this.shift[i]) < 0.02) this.shift[i] = 0;
    }
    let vCap = Math.min(this.vCap[i], kerbCap);
    if (ld >= 0 && vCap > target) vCap = 9;
    // stepping aside round a parked car just ahead: slower until clear of it
    if (this.carSlow[i] && this.carHold[i] > 0) {
      const cap = this.carSlow[i] === 2 ? 0 : 0.5;
      if (vCap > cap) vCap = cap;
      this.carWait[i] = cap === 0 ? this.carWait[i] + dt : 0;
    } else if (this.carWait[i] > 0) this.carWait[i] = Math.max(0, this.carWait[i] - dt);
    // held up by someone (not by a kerb) for a while
    this.blocked[i] = this.vCap[i] < 0.1 && target > 0.3 && kerbCap > 1 ? this.blocked[i] + dt : 0;
    // two people nose to nose on the curve between two paths cannot turn round: after a few seconds they edge
    // past each other slowly (the separation pushes them apart sideways)
    if (c.onStep && this.blocked[i] > (this.headOn[i] === 1 ? 2.5 : 5) && vCap < 0.4) vCap = 0.4;
    // nose to nose with no room to pass (a narrow path, neighbours on both sides in a dense stream), or behind
    // somebody who stands in the way: after a moment they edge by slowly, out to the very edges of the path, a
    // shoulder turned; two who wait for each other would hold up everybody behind them
    if (!c.onStep && this.headOn[i] > 0 && this.blocked[i] > (this.headOn[i] === 1 ? 1 : 2)) this.squeezeT[i] = 3;
    // the player stands in the way: round them over the edge of the pavement after a moment (nobody stops in
    // front of the player to stare; with no way round at all they turn back, see below)
    if (!c.onStep && this.byPlayer[i] === 1 && this.blocked[i] > 0.8) this.squeezeT[i] = 3;
    const squeeze = !c.onStep && this.squeezeT[i] > 0;
    if (squeeze) {
      this.squeezeT[i] -= dt;
      if (this.squeezeT[i] < 2.2 && vCap < 0.35 && this.byPlayer[i] === 0) {
        // first aside, then past
        const slow = this._capC < 0.42 && this._capC > -0.42 && this.blocked[i] < 2.5 ? 0.12 : 0.35;
        if (vCap < slow) vCap = slow;
      }
    } else this.squeezeT[i] = 0;
    // what the hand holds and the weather (life.md 6.6 [E]): who reads a phone walks a fifth slower, in rain those without an umbrella hurry,
    // on ice and slush everybody is a fifth slower
    const hand = this.arms[i] & 15;
    const pace = (hand === ARM.PHONE ? 0.8 : 1) * (this.weather.rain > 0.3 && hand !== ARM.UMBRELLA ? 1.12 : 1) * (this.stepK < 1 ? 0.8 : 1);
    const goal = Math.min(target * pace, vCap);
    const v0 = this.v[i];
    const v = goal > v0 ? Math.min(goal, v0 + 1.1 * dt) : Math.max(goal, v0 - 3.2 * dt);
    this.v[i] = v;
    // lateral: towards the target at a walking pace, never a jump
    if (!c.onStep) {
      let latT = this.baseLat[i] + this.shift[i];
      if (ld >= 0) {
        const f = this.file[i];
        latT = this.cursors[ld].lateral + (f > 0 ? 0 : this.side[i]) + this.shift[i];
        if (f > 0) this.file[i] = f - dt;
      }
      // stepping aside for someone on a narrow pavement: out to its very edge (the band keeps half a metre off
      // the walls and the kerb as it is), so that two pass without brushing shoulders
      latT = this._clampLat(c.wd, latT, squeeze ? 0.5 : this.shift[i] !== 0 ? -1 : 0);
      // off this lane's band (just come round a corner from a lane that ran elsewhere): back in on a diagonal
      const off = c.lateral < this._lo || c.lateral > this._hi;
      if (latT > this.sideHi[i]) latT = this.sideHi[i];
      else if (latT < this.sideLo[i]) latT = this.sideLo[i];
      // the next lane keeps the lateral through the corner: get into its band in good time
      const toEnd = c.next >= 0 ? c.toEnd() : 99;
      if (toEnd < 6) {
        const lo0 = this._lo + 0.3;
        const hi0 = this._hi - 0.3;
        this._band(c.next);
        let lo = this._lo + 0.3;
        let hi = this._hi - 0.3;
        if (lo > hi) lo = hi = (lo + hi) * 0.5;
        // only where both bands overlap (a corner joins them; else stay on this one)
        if (lo < hi0 && hi > lo0) {
          if (lo < lo0) lo = lo0;
          if (hi > hi0) hi = hi0;
          if (latT < lo) latT = lo;
          else if (latT > hi) latT = hi;
        }
      }
      // feel the ground ahead now and then: a wall or the roadway there (a bend the lane's band does not know)
      // moves this person's own line away from it
      if ((this._frame + i) % 12 === 0 && this.places && ld < 0 && c.s > 2 && c.toEnd() > 4) {
        const P = this.places;
        const ax = this.x[i] + this.hx[i] * 1.2;
        const az = this.z[i] + this.hz[i] * 1.2;
        if (isBlocked(P.blockedAt(ax, az))) {
          const rx = -this.hz[i] * 0.6;
          const rz = this.hx[i] * 0.6;
          const bl = isBlocked(P.blockedAt(ax - rx, az - rz));
          const br = isBlocked(P.blockedAt(ax + rx, az + rz));
          let d;
          if (bl !== br) d = bl ? 0.4 : -0.4;
          else {
            this._band(c.wd);
            const m = (this._lo + this._hi) * 0.5 - this.baseLat[i];
            d = m > 0.4 ? 0.4 : m < -0.4 ? -0.4 : m;
          }
          this.baseLat[i] += d;
          if (d > 0 ? this.shift[i] < 0 : this.shift[i] > 0) this.shift[i] = 0;
        }
      }
      // a parked car on the line: keep to a lateral that passes it, stepping aside briskly
      latT = this._cars(i, c, latT, dt);
      const hold = this.carHold[i] > 0;
      const rate = (hold ? 0.45 + 0.6 * Math.min(1, v) : off || squeeze ? 0.3 + 0.8 * Math.min(1, v) : 0.18 + 0.35 * Math.min(1, v)) * dt;
      const dl = latT - c.lateral;
      c.lateral += dl > rate ? rate : dl < -rate ? -rate : dl;
      this.nudge[i] = 0;
    } else {
      // on a step: sidestep off the curve (it starts from nothing and goes over into the next lane's lateral),
      // away from a parked car on it
      if (this._park) this._carsStep(i, dt);
      const sh = this.shift[i];
      const round = this.carHold[i] > 0;
      const nT = round ? this.carLat[i] : sh > NUDGE ? NUDGE : sh < -NUDGE ? -NUDGE : sh;
      const rate = (round || this.nudge[i] > NUDGE || this.nudge[i] < -NUDGE ? 0.7 : 0.18 + 0.35 * Math.min(1, v)) * dt;
      const dn = nT - this.nudge[i];
      this.nudge[i] += dn > rate ? rate : dn < -rate ? -rate : dn;
    }
    // move
    if (v > 0) {
      const prev = c.wd;
      const was = c.onStep;
      // the last look at the kerb, whatever was decided some steps back (the way round a corner to a mapped
      // crossing takes seconds, and a lane of no length between two steps leaves no room to stop): nobody
      // steps off the kerb into a car that is on the crossing or about to be
      let d = v * dt;
      if (!was && c.next >= 0 && d > c.toEnd() - 0.02 && c.step.cross !== CROSS.NONE && !this._lastLook(i, c, sig, occ)) {
        d = Math.max(0, c.toEnd() - 0.03);
        this.v[i] = 0;
      }
      const ev = c.advance(d);
      // off a step: the sidestep taken on it goes on as the place across the lane (tapered away before the end of
      // the curve, it led people through whoever stood at the corner)
      if (was && !c.onStep && this.nudge[i] !== 0) {
        c.lateral += this.nudge[i];
        this.nudge[i] = 0;
        this.carHold[i] = this.carSlow[i] = 0;
      }
      // the lane changes only when the next one is joined; a step starts when the cursor leaves a lane
      if (c.wd !== prev) this._joined(i, prev, c, occ);
      if (c.onStep && (!was || c.wd !== prev)) this._enterStep(i, c, occ);
      if (ev === EV_HELD) this._turnBack(i, c);
      this.walked[i] += v * dt;
    }
    this._pose(i, c);
    // down the stairs of an underpass and in at the doors at their foot (the passage itself is not there)
    if (this.y[i] < -2 && this._atUnderpass(i)) {
      this.release(i);
      return;
    }
    // the body turns smoothly
    const hx = _sample.hx;
    const hz = _sample.hz;
    this.hx[i] = hx;
    this.hz[i] = hz;
    turnTo(this, i, Math.atan2(-hx, -hz), dt * TURN_WALK, dt * 4);
    // decisions now and then
    this.think[i] -= dt;
    if (this.think[i] <= 0) {
      this.think[i] = 0.7 + rng.next() * 0.6;
      if (this._shut.length > 0 && this._atBarrier(i, c)) return;
      this._decide(i, c);
    }
    // stuck behind something for a long time: turn round
    if (this.blocked[i] > (this.byPlayer[i] === 1 ? 3.5 : 12) && ld < 0) {
      this.blocked[i] = 0;
      this._turnBack(i, c);
    }
  }

  /**
   * On a step (a corner curve, a crossing; no band to keep to) a car stands over the line just ahead, parked there
   * or caught in the queue: round its nearer end, as far off the line as `STEP_ROUND`; where the next car stands
   * bumper to bumper they wait for it to move on, for a while. A probe every 4th frame. Allocation-free.
   */
  _carsStep(i, dt) {
    if (this.carHold[i] > 0) this.carHold[i] -= dt;
    if (((this._frame + i) & 3) !== 0) return;
    const T = this._park;
    const hx = this.hx[i];
    const hz = this.hz[i];
    const x = this.x[i];
    const z = this.z[i];
    const y = this.y[i];
    this.carProbes++;
    const nd = this.nudge[i];
    // ahead on the line itself (where they come back to), and ahead of where they are now
    const ox = x + hz * nd;
    const oz = z - hx * nd;
    let near = 0;
    if (T.parkedAt(x + hx * 0.7, z + hz * 0.7, CAR_PAD, _car, y)) near = 0.7;
    else if (T.parkedAt(ox + hx * 1.7, oz + hz * 1.7, CAR_PAD + 0.1, _car, y)) near = 1.7;
    else if (nd !== 0 && T.parkedAt(ox, oz, CAR_PAD + 0.1, _car, y)) near = 2; // still beside it
    if (near === 0) {
      if (this.carSlow[i] === 2) this.carSlow[i] = 0;
      return;
    }
    // its extent across this walker's line
    const fr = _car.fz * hx - _car.fx * hz;
    const ec = _car.hl * Math.abs(fr) + _car.hw * Math.sqrt(Math.max(0, 1 - fr * fr));
    const oc = (_car.z - oz) * hx - (_car.x - ox) * hz;
    const left = oc - ec - CAR_CLEAR;
    const right = oc + ec + CAR_CLEAR;
    const cx = _car.x;
    const cz = _car.z;
    const live = _car.live;
    const first = Math.abs(left - nd) <= Math.abs(right - nd) ? left : right;
    let pick = NaN;
    for (let k = 0; k < 2 && pick !== pick; k++) {
      const cand = k === 0 ? first : left + right - first;
      if (cand > STEP_ROUND || cand < -STEP_ROUND) continue;
      // beside the car they pass, half a body each way, no other one stands
      const along = (cx - ox) * hx + (cz - oz) * hz;
      if (T.parkedAt(ox - hz * cand + hx * along, oz + hx * cand + hz * along, 0.15, null, y)) continue;
      pick = cand;
    }
    if (pick !== pick) {
      // (caught against it already, or out of patience: past it as they can)
      if (live && this.carWait[i] < CAR_PATIENCE && !T.parkedAt(x, z, 0.1, null, y)) {
        this.carSlow[i] = 2;
        this.carLat[i] = nd;
        this.carHold[i] = 0.5;
      } else {
        this.carSlow[i] = 0;
        this.shift[i] = oc > 0 ? -NUDGE : NUDGE;
      }
      return;
    }
    if (this.carHold[i] <= 0 || Math.abs(pick - this.carLat[i]) > 0.3) this.carSteps++;
    this.carLat[i] = pick;
    this.carHold[i] = 0.6;
    // not into its wing while they are still stepping aside
    const off = Math.abs(pick - nd);
    this.carSlow[i] = near < 1 && off > 0.35 ? (live ? 2 : 1) : off > 0.8 ? 1 : 0;
  }

  /**
   * Parked cars on a walker's line (a parking lane inside a pavement's band, a yard, a lane shared with cars):
   * when a car stands on the line it wants (`latT`), it keeps for a while to a lateral that passes the car: the
   * side nearer that line, inside the band, or up to `CAR_EXT` beyond it where the ground is free and no other
   * car stands. Returns the lateral target. Cheap: one wide probe every 8th frame; three close ones every 2nd
   * frame only while a car is near. Allocation-free.
   */
  _cars(i, c, latT, dt) {
    const T = this._park;
    const holding = this.carHold[i] > 0;
    if (holding) this.carHold[i] -= dt;
    if (!T) return latT;
    const keep = holding ? this.carLat[i] : latT;
    const f = this._frame + i;
    const hx = this.hx[i];
    const hz = this.hz[i];
    const rx = -hz;
    const rz = hx;
    const xi = this.x[i];
    const zi = this.z[i];
    const yi = this.y[i];
    // (somebody walking along a lane makes way for a car that comes at a crawl; on a crossing the car waits)
    const creep = this.g.edgeFlags[wdEdge(c.wd)] & EDGE.CROSSING ? undefined : CREEP_V;
    if (this.carNear[i] > 0) {
      this.carNear[i] -= dt;
      if (f % 2 !== 0) return keep;
    } else {
      if (f % 8 !== 0) return keep;
      this.carProbes++;
      if (!T.parkedAt(xi + hx * 1.5, zi + hz * 1.5, 1.6, null, yi, creep)) return keep;
      this.carNear[i] = 1.5;
    }
    // look along the line this walker wants, not the one it keeps while passing (that would weave)
    const ox = xi + rx * (latT - c.lateral);
    const oz = zi + rz * (latT - c.lateral);
    let hit = false;
    let a0 = 0;
    for (let k = 0; k < 3 && !hit; k++) {
      a0 = k === 0 ? 0.2 : k === 1 ? 1.3 : 2.5;
      this.carProbes++;
      hit = T.parkedAt(ox + hx * a0, oz + hz * a0, CAR_PAD, _car, yi, creep);
    }
    if (!hit) return keep;
    this.carNear[i] = 1.5;
    const live = _car.live;
    // the car's extent across this walker's line, as laterals
    const fr = _car.fx * rx + _car.fz * rz;
    const ec = _car.hl * Math.abs(fr) + _car.hw * Math.sqrt(Math.max(0, 1 - fr * fr));
    const oc = c.lateral + (_car.x - xi) * rx + (_car.z - zi) * rz;
    const left = oc - ec - CAR_CLEAR;
    const right = oc + ec + CAR_CLEAR;
    // still passing it on the side taken so far: keep to it
    if (holding) {
      const cl = this.carLat[i];
      if (cl <= left + 0.05 || cl >= right - 0.05) {
        this.carHold[i] = CAR_HOLD;
        return cl;
      }
    }
    this._band(c.wd);
    let lo = this._lo + 0.3;
    let hi = this._hi - 0.3;
    if (lo > hi) lo = hi = (lo + hi) * 0.5;
    // the side inside the band first (else the nearer one)
    const inL = left >= lo && left <= hi;
    const inR = right >= lo && right <= hi;
    const first = inL !== inR ? (inL ? left : right) : Math.abs(left - latT) <= Math.abs(right - latT) ? left : right;
    const second = first === left ? right : left;
    let pick = NaN;
    for (let k = 0; k < 2 && pick !== pick; k++) {
      const cand = k === 0 ? first : second;
      if (cand < lo - CAR_EXT || cand > hi + CAR_EXT) continue;
      const d = cand - c.lateral;
      const px = xi + rx * d + hx * 1.3;
      const pz = zi + rz * d + hz * 1.3;
      // another car there (both sides of a yard lane): not this way
      this.carProbes++;
      if (T.parkedAt(px, pz, CAR_PAD - 0.1, null, yi, creep)) continue;
      // beyond the band only where the ground is free (not a wall, the water, a lawn; not out onto the carriageway
      // from a pavement)
      if ((cand < lo || cand > hi) && this.places) {
        const b = this.places.blockedAt(px, pz);
        if (b === BLOCK.BUILDING || b === BLOCK.WATER || b === BLOCK.LAWN) continue;
        if (b === BLOCK.ROADWAY && this.places.blockedAt(xi, zi) === BLOCK.FREE) continue;
      }
      pick = cand;
    }
    if (pick !== pick) {
      // no way round a vehicle that will move on (a tram at its stop, a car across the entry): wait for it a while
      if (live && a0 > 1 && this.carWait[i] < CAR_PATIENCE) {
        this.carLat[i] = c.lateral;
        this.carHold[i] = 0.4;
        this.carSlow[i] = 2;
        return c.lateral;
      }
      return keep;
    }
    if (!holding || Math.abs(pick - this.carLat[i]) > 0.1) this.carSteps++;
    this.carLat[i] = pick;
    this.carHold[i] = CAR_HOLD;
    this.carSlow[i] = Math.abs(pick - c.lateral) > 0.35 && a0 < 1.5 ? 1 : 0;
    return pick;
  }

  /**
   * The crossing at the far end of the crossing footway `wdNext`: fills `_xs` and remembers the lane beyond it
   * in `plan[i]`. False when it leads to no crossing.
   */
  _crossPlan(i, wdNext) {
    if (this.planFrom[i] === wdNext && this.plan[i] >= 0) {
      this.walk.step(wdNext, this.plan[i], _xs);
      return _xs.cross !== CROSS.NONE;
    }
    const w = this.walk;
    const n = w.options(wdNext, _optWd, null, 400, _optKind);
    let best = NONE;
    for (let k = 0; k < n; k++) {
      if (_optKind[k] === CROSS.NONE) continue;
      best = _optWd[k];
      if (this.g.edgeFlags[wdEdge(best)] & EDGE.CROSSING) break; // straight on over the street
    }
    if (best < 0) return false;
    w.step(wdNext, best, _xs);
    this.plan[i] = best;
    this.planFrom[i] = wdNext;
    return true;
  }

  /**
   * May agent i step onto the carriageway now? `width` is the widest carriageway crossed (m).
   */
  _mayCross(i, cross, key, key2, sig, occ, width = 0) {
    const zone = this.lane[i] >= 0 ? this.laneZone[this.lane[i]] : ZONE.C;
    if (cross === CROSS.SIGNAL) {
      const a = sig.pedestrian(key);
      const b = key2 >= 0 ? sig.pedestrian(key2) : WALK.GO;
      if ((a === WALK.GO || a === WALK.NONE) && (b === WALK.GO || b === WALK.NONE)) {
        this.decided[0]++;
        return true;
      }
      // a few cross on red when the road is empty: 10 % on Nevsky and the main streets, 40 % on quiet ones
      // (life.md 6.3 crossing). Nobody runs the red over a broad avenue (Liteyny, Nevsky: 4-6 lanes and the
      // tram tracks), where the cars would come before they are over: only over a carriageway of two lanes
      const quiet = zone === ZONE.C || zone === ZONE.D || zone === ZONE.NIGHT || zone === ZONE.E;
      const comply = quiet ? 0.6 : 0.9;
      if (width > (quiet ? 14 : 9.5)) return false;
      const horizon = 4 + width / 1.2;
      if (this.jay[i] > comply && occ.crossingClear(key, horizon) && (key2 < 0 || occ.crossingClear(key2, horizon))) {
        this.decided[1]++;
        return true;
      }
      return false;
    }
    // over an unmarked street: only when no car would come before they are over (at about 1.2 m/s)
    const horizon = cross === CROSS.ZEBRA ? 3.5 : Math.max(5.5, 2.5 + width / 1.2);
    return occ.crossingClear(key, horizon) && (key2 < 0 || occ.crossingClear(key2, horizon));
  }

  /**
   * At the kerb, this frame's move would take agent i onto the carriageway: is it still as free as when they
   * decided to go? If not they wait at the kerb (counted as waiting, so that drivers who have yet to reach
   * their line let them over) and decide again.
   */
  _lastLook(i, c, sig, occ) {
    if (!this.go[i]) return false;
    const st = c.step;
    const h = st.cross === CROSS.SIGNAL && sig.pedestrian(st.key) === WALK.GO ? 1.5 : 2.5;
    // ... and no body of a vehicle on the first metres of the way across (a turn of another node of the junction)
    const body = typeof occ.bodyNear === 'function' && occ.bodyNear(this.x[i], this.z[i], this.x[i] + st.x1 - st.x0, this.z[i] + st.z1 - st.z0, st.key, st.key2);
    if (!body && (st.key < 0 || occ.crossingClear(st.key, h)) && (st.key2 < 0 || occ.crossingClear(st.key2, h))) return true;
    this.go[i] = 0;
    if (this.waitKey[i] < 0 && st.key >= 0) {
      occ.crossWait(st.key, 1);
      this.waitKey[i] = st.key;
    }
    return false;
  }

  _enterStep(i, c, occ) {
    const st = c.step;
    this.carHold[i] = this.carSlow[i] = 0;
    if (this.waitKey[i] >= 0) {
      occ.crossWait(this.waitKey[i], -1);
      this.waitKey[i] = NONE;
    }
    if (st.cross !== CROSS.NONE) {
      this.go[i] = 0;
      this.plan[i] = NONE;
      this.crossed[st.cross]++;
      if (st.cross === CROSS.SIGNAL && this.nav.signals.pedestrian(st.key) === WALK.STOP) this.crossedOnRed++;
      if (st.key >= 0) {
        occ.crossEnter(st.key);
        this.key1[i] = st.key;
      }
      if (st.key2 >= 0) {
        occ.crossEnter(st.key2);
        this.key2[i] = st.key2;
      }
    }
  }

  _joined(i, prev, c, occ) {
    if (this.waitKey[i] >= 0) occ.crossWait(this.waitKey[i], -1);
    this.waitKey[i] = NONE;
    if (this.key1[i] >= 0) occ.crossLeave(this.key1[i]);
    if (this.key2[i] >= 0) occ.crossLeave(this.key2[i]);
    this.key1[i] = this.key2[i] = NONE;
    if (!(this.g.edgeFlags[wdEdge(c.wd)] & EDGE.CROSSING)) {
      this.go[i] = 0;
      this.plan[i] = NONE;
    }
    this._prevWd[i] = prev;
    const ln = this._laneOf[c.wd >> 1];
    if (ln !== this.lane[i]) {
      if (this.lane[i] >= 0) this.laneCnt[this.lane[i]]--;
      this.lane[i] = ln;
      if (ln >= 0) this.laneCnt[ln]++;
    }
    // the new lane has its own width: keep right on it
    if (this.leader[i] < 0) {
      let lat = this._keepRight(c.wd, hashFloat('lat', i, this.gen[i]));
      if (this.kind[i] === KIND.GUIDE) lat = this._guideLat(c.wd, lat, this.gHalf[i]);
      this.baseLat[i] = this._clampLat(c.wd, lat);
    }
  }

  /**
   * Where the guide of a group walks on a lane: with room for the columns behind on both sides, and on a
   * pavement that is not wide to the right, so that those who come the other way pass on the left.
   * @param {number} wd directed lane @param {number} lat the line the guide would take alone
   * @param {number} half metres from the guide's line to the outer columns
   */
  _guideLat(wd, lat, half) {
    this._band(wd);
    const lo = this._lo + 0.55 + half;
    const hi = this._hi - 0.55 - half;
    if (lo > hi) return (this._lo + this._hi) * 0.5;
    if (this._hi - this._lo < 4.4 + 2 * half) return hi;
    const m = Math.max(1.4, 0.55 + half);
    return Math.max(this._lo + m, Math.min(this._hi - m, lat));
  }

  /** Keep a lateral position on the pavement: inside its width and off the carriageway beside it. */
  /** Clamp a lateral to the lane's band (`ext` metres more on each side: squeezing past on a narrow path). */
  _clampLat(wd, lat, ext = 0) {
    this._band(wd);
    // ext -1: the edge of a narrow band (under 2.2 m), for the moment of passing someone
    if (ext < 0) ext = this._hi - this._lo < 2.2 ? 0.22 : 0;
    let lo = this._lo + 0.3 - ext;
    let hi = this._hi - 0.3 + ext;
    if (lo > hi) lo = hi = (lo + hi) * 0.5;
    return lat < lo ? lo : lat > hi ? hi : lat;
  }

  /** Position of a walker from its cursor, with the sidestep on a step. */
  _pose(i, c) {
    c.sample(_sample);
    let x = _sample.x;
    let z = _sample.z;
    const nd = this.nudge[i];
    if (c.onStep && nd !== 0) {
      x += -_sample.hz * nd;
      z += _sample.hx * nd;
    }
    this.x[i] = x;
    this.y[i] = _sample.y;
    this.z[i] = z;
  }

  /** Which draw spans near the player are shut to people on foot now. */
  _readDraw() {
    const shut = this._shut;
    shut.length = 0;
    for (const b of this._spanBoxes) {
      if (hyp(b.mx - this.px, b.mz - this.pz) > this.radius + 150) continue;
      if (drawClosed(b.name, this.hour, this.day)) shut.push(b);
    }
    // the leaves are up: whoever still stands there or before them (the clock was set to the night in the menu) is gone at once
    // rather than walking on in the air
    for (let k = shut.length - 1; k >= 0; k--) {
      const b = shut[k];
      if (!(drawOpening(b.name, this.hour, this.day) > 0.02)) continue;
      for (let i = 0; i < this.cap; i++) if (this.mode[i] !== MODE.FREE && this._shutSpanAt(this.x[i], this.z[i], SPAN_GATE - 1) === b) this.release(i);
    }
  }

  /** The shut draw span whose closed zone (the lifting part and `pad` metres before each end) holds the point. */
  _shutSpanAt(x, z, pad) {
    const shut = this._shut;
    for (let k = 0; k < shut.length; k++) {
      const b = shut[k];
      const dx = x - b.x0;
      const dz = z - b.z0;
      const t = dx * b.ux + dz * b.uz;
      if (t < -pad || t > b.len + pad) continue;
      const d = dz * b.ux - dx * b.uz;
      if (d > -b.hw - 1.5 && d < b.hw + 1.5) return b;
    }
    return null;
  }

  /**
   * The barrier of a shut draw span ahead: nobody walks past it, they turn back. Someone caught beyond it when
   * it came down walks on and off the bridge (they have the five minutes before the leaves rise).
   */
  _atBarrier(i, c) {
    if (c.onStep) return false;
    const x = this.x[i];
    const z = this.z[i];
    if (this._shutSpanAt(x, z, SPAN_GATE)) return false;
    if (!this._shutSpanAt(x + this.hx[i] * 4, z + this.hz[i] * 4, SPAN_GATE)) return false;
    this.leader[i] = NONE;
    this._turnBack(i, c);
    return true;
  }

  /** Is the point well inside a carriageway (roadway 1.3 m all round: not the kerb's edge, not a pavement)? */
  _inRoad(x, z) {
    const P = this.places;
    if (!P || P.blockedAt(x, z) !== BLOCK.ROADWAY) return false;
    return P.blockedAt(x + 1.3, z) === BLOCK.ROADWAY && P.blockedAt(x - 1.3, z) === BLOCK.ROADWAY && P.blockedAt(x, z + 1.3) === BLOCK.ROADWAY && P.blockedAt(x, z - 1.3) === BLOCK.ROADWAY;
  }

  /** Turn round on the spot (a dead end, or a way that stays blocked). */
  _turnBack(i, c) {
    if (c.onStep) return;
    const occ = this.nav.occupancy;
    if (this.waitKey[i] >= 0) occ.crossWait(this.waitKey[i], -1);
    this.waitKey[i] = NONE;
    this.go[i] = 0;
    this.plan[i] = NONE;
    const len = this.walk.length(c.wd);
    const lat = c.lateral;
    c.place(c.wd ^ 1, Math.max(0, len - c.s), -lat);
    this.v[i] = 0;
    // a leader turning round would walk into its own group: the others go on alone
    for (let j = 0; j < this.cap; j++) if (this.leader[j] === i) this.leader[j] = NONE;
  }

  /** Has the walker reached the doors at the foot of a stair well (world/roads/wells.js)? */
  _atUnderpass(i) {
    const g = this.g.heights.ground;
    if (!g || typeof g.heightAt !== 'function') return false;
    g.heightAt(this.x[i], this.z[i], 1);
    return g.inWell === true && g.wellLeft < 0.55;
  }

  /**
   * What catches a walker's eye for the next moment (life.md 6.3): visitors look up at the sight they walk past, anyone may look into a
   * shop window beside the way. The head turns there while they walk on (`update`); it takes none of the crowd's random numbers.
   */
  _lookFor(i, k) {
    this.lookK[i] = 0;
    const P = this.places;
    if (!P) return;
    // (a turned head is seen from near only: nobody further off is asked)
    if ((this.x[i] - this.px) ** 2 + (this.z[i] - this.pz) ** 2 > LOOK_SEEN2) return;
    const h = hash01(i * 7919 + this.gen[i], Math.floor(this._time * 1.3));
    const visitor = k === KIND.TOURIST || k === KIND.GUIDE || k === KIND.CHILD;
    if (h < (visitor ? 0.5 : 0.1)) {
      const lm = P.landmarkNear(this.x[i], this.z[i], 170);
      if (lm) {
        this.lookX[i] = lm.x;
        this.lookZ[i] = lm.z;
        this.lookK[i] = 1;
        return;
      }
    }
    if (h > 0.72 && P.nearest(PLACE.SHOP, this.x[i], this.z[i], 8, _phit)) {
      this.lookX[i] = _phit.x;
      this.lookZ[i] = _phit.z;
      this.lookK[i] = 1;
    }
  }

  /** Occasional decisions of a walker: stop at a shop window, take a photograph, look around. */
  _decide(i, c) {
    const rng = this.rng;
    const k = this.kind[i];
    this._lookFor(i, k);
    if (this.leader[i] >= 0) {
      this.headT[i] = (rng.next() - 0.5) * 0.5;
      return;
    }
    // look around: tourists a lot, residents little
    const wander = k === KIND.TOURIST || k === KIND.GUIDE || k === KIND.CHILD ? 0.9 : 0.3;
    this.headT[i] = rng.next() < 0.5 ? 0 : (rng.next() - 0.5) * wander;
    if (c.onStep || c.step.cross !== CROSS.NONE && c.next >= 0 && c.toEnd() < 6) return;
    const P = this.places;
    // the dog decides: a halt of 5-40 s at a wall, a post, a kerb (life.md 6.5)
    if (this.role[i] === ROLE_DOG_WALKER) {
      if (this.dogs && this.walked[i] > this.nextStop[i]) {
        this.nextStop[i] = this.walked[i] + 25 + rng.next() * 70;
        if (this.dogs.sniffPoint(i, rng, _dogAt)) this._startStand(i, WHY.DOG, 5 + rng.next() * rng.next() * 35, _dogAt.x, _dogAt.z);
      }
      return;
    }
    const tourist = k === KIND.TOURIST || k === KIND.GUIDE;
    // guided groups halt at the sights: 3-6 min in a semicircle (shortened)
    if (k === KIND.GUIDE && P && this.walked[i] > this.nextStop[i]) {
      const lm = P.landmarkNear(this.x[i], this.z[i], 140);
      if (lm) {
        this.nextStop[i] = this.walked[i] + 150 + rng.next() * 150;
        this._startStand(i, WHY.GUIDE, 60 + rng.next() * 120, lm.x, lm.z);
        return;
      }
    }
    // tourists photograph every 40-120 m, towards a landmark within 300 m (life.md 6.3)
    if (tourist && k !== KIND.GUIDE && P && this.walked[i] > this.nextStop[i]) {
      this.nextStop[i] = this.walked[i] + 40 + rng.next() * 80;
      const lm = P.landmarkNear(this.x[i], this.z[i], 300);
      if (lm && rng.next() < 0.7) {
        this._startStand(i, WHY.PHOTO, 5 + rng.next() * 20, lm.x, lm.z);
        return;
      }
    }
    // shop windows (3-8 s) and the phone
    if (P && (k === KIND.RESIDENT || k === KIND.TOURIST || k === KIND.STUDENT || k === KIND.ELDERLY)) {
      if (P.nearest(PLACE.SHOP, this.x[i], this.z[i], 7, _phit) && rng.next() < (tourist ? 0.12 : 0.05)) {
        this._startStand(i, WHY.WINDOW, 3 + rng.next() * 5, _phit.x, _phit.z);
        return;
      }
    }
    if (k === KIND.CLEANER && rng.next() < 0.15) {
      this._startStand(i, WHY.SWEEP, 8 + rng.next() * 20, this.x[i] + this.hx[i], this.z[i] + this.hz[i]);
      return;
    }
    if (k === KIND.RESIDENT && rng.next() < 0.004) this._startStand(i, WHY.PHONE, 3 + rng.next() * 8, this.x[i] + this.hx[i], this.z[i] + this.hz[i]);
  }

  /** Stop and stand facing a point for `t` seconds (followers stand with their leader). */
  _startStand(i, why, t, fx, fz) {
    const c = this.cursors[i];
    if (c.onStep) return;
    // nobody stops pressed against a parked car
    if (this._park && this._park.parkedAt(this.x[i], this.z[i], CAR_PAD, null)) return;
    // nobody stops where someone else already stands (a group stops together)
    if (this.leader[i] < 0 && this._crowded(i, 0.75)) return;
    // nor on a draw span that is about to lift
    if (this._shut.length > 0 && this._shutSpanAt(this.x[i], this.z[i], SPAN_GATE)) return;
    // nor right at the player (a photograph taken over their shoulder, a stop at their elbow)
    if (this._hasPlayer && (this.x[i] - this.px) ** 2 + (this.z[i] - this.pz) ** 2 < STOP_CLEAR2) return;
    this.mode[i] = MODE.STAND;
    this.why[i] = why;
    this.timer[i] = t;
    this.tx[i] = fx;
    this.tz[i] = fz;
    let yaw = Math.atan2(-(fx - this.x[i]), -(fz - this.z[i]));
    let arms = this.armsWalk[i];
    if (why === WHY.PHOTO) arms = this.rng.next() < 0.6 ? ARM.PHOTO + 16 * ARM.PHOTO : arms;
    else if (why === WHY.PHONE) arms = ARM.PHONE + (arms & ~15);
    else if (why === WHY.GUIDE) {
      if (this.kind[i] === KIND.GUIDE) yaw += Math.PI; // the guide faces the group, back to the sight
      else if (this.rng.next() < 0.3) arms = ARM.PHOTO + 16 * ARM.PHOTO;
    } else if (why === WHY.WINDOW || why === WHY.TALK) {
      if ((arms & 15) === ARM.SWING) arms = (arms & ~15) | (this.rng.next() < 0.5 ? ARM.HANG : ARM.BEHIND);
      if ((arms >> 4) === ARM.SWING) arms = (arms & 15) | (16 * ARM.HANG);
    }
    this.arms[i] = arms;
    this.tyaw[i] = yaw;
    if (this.leader[i] >= 0 && why !== WHY.GUIDE) {
      // a follower faces the same way as the leader, or the leader when talking
      this.tyaw[i] = why === WHY.TALK ? Math.atan2(-(this.x[this.leader[i]] - this.x[i]), -(this.z[this.leader[i]] - this.z[i])) : yaw;
    }
  }

  _stand(i, dt) {
    const c = this.cursors[i];
    const v0 = this.v[i];
    this.v[i] = Math.max(0, v0 - 3 * dt);
    if (this.v[i] > 0) c.advance(this.v[i] * dt);
    this._pose(i, c);
    turnTo(this, i, this.tyaw[i], dt * TURN_STAND);
    this.timer[i] -= dt;
    const ld = this.leader[i];
    let done = this.timer[i] <= 0;
    if (ld >= 0 && (this.mode[ld] !== MODE.STAND || this.gen[ld] !== this.leaderGen[i])) done = true;
    if (done) {
      this.mode[i] = MODE.WALK;
      this.arms[i] = this.armsWalk[i];
      this.why[i] = WHY.NONE;
      this.headT[i] = 0;
    } else if (this.why[i] === WHY.PHOTO || this.why[i] === WHY.GUIDE) {
      // looking at the sight
      if (((this._frame + i) & 63) === 0) this.headT[i] = (this.rng.next() - 0.5) * 0.5;
    }
  }

  /**
   * One of a queue whose place has moved on (scenes.js `_moveUp`): a few steps up to it, when the one before has
   * started. @returns {boolean} walking
   */
  _toPlace(i, dt) {
    const f = this._fixedList[this.fixedId[i]];
    if (!f) return false;
    const dx = f.x - this.x[i];
    const dz = f.z - this.z[i];
    const d = hyp(dx, dz);
    if (d < 0.04 || (this.v[i] <= 0 && d < 0.3)) return false;
    if (this.blocked[i] > 0) {
      this.blocked[i] -= dt;
      return false;
    }
    // not through the player
    if (this._hasPlayer) {
      const ax = this.px - this.x[i];
      const az = this.pz - this.z[i];
      if (ax * ax + az * az < 0.75 * 0.75 && ax * dx + az * dz > 0) return false;
    }
    this.v[i] = Math.min(this.v[i] + 1.4 * dt, 0.3 + d * 0.6, 1.2);
    const s = Math.min(d, this.v[i] * dt);
    this.hx[i] = dx / d;
    this.hz[i] = dz / d;
    this.x[i] += this.hx[i] * s;
    this.z[i] += this.hz[i] * s;
    this.y[i] = this._heightAt(this.x[i], this.z[i]);
    if (d > 0.25) turnTo(this, i, Math.atan2(-dx, -dz), dt * 4);
    return true;
  }

  /** Agent `i` leaves its place in a queue: in at the door (`tx`, `tz`), or off with the passers-by (NaN). */
  leavePlace(i, tx, tz) {
    const f = this._fixedList[this.fixedId[i]];
    if (f && f.agent === i) f.agent = NONE;
    this.fixedId[i] = NONE;
    this.pin[i] = 0;
    this.act[i] = 0;
    this.role[i] = 0;
    this.blocked[i] = 0;
    this.arms[i] = this.armsWalk[i];
    if (tx === tx) {
      this.tx[i] = tx;
      this.tz[i] = tz;
      this.mode[i] = MODE.LEAVE;
    } else this.timer[i] = 0;
  }

  /** Agent `i`, whose place this was not, takes the place `f` of a queue and walks up to it after `delay` seconds. */
  takePlace(i, f, delay) {
    f.agent = i;
    this.fixedId[i] = f.id;
    this.tyaw[i] = -f.yaw;
    this.blocked[i] = delay;
  }

  /** Somebody who walks past the place `f` alone, within `r` metres, stops and joins the queue. */
  recruit(f, r) {
    let best = NONE;
    let bd = r * r;
    for (let i = 0; i < this.cap; i++) {
      if (this.mode[i] !== MODE.WALK || this.leader[i] >= 0 || this.role[i] !== 0 || this.key1[i] >= 0 || this.cursors[i].onStep) continue;
      const k = this.kind[i];
      if (k !== KIND.TOURIST && k !== KIND.STUDENT && k !== KIND.RESIDENT) continue;
      const dx = this.x[i] - f.x;
      const dz = this.z[i] - f.z;
      const d2 = dx * dx + dz * dz;
      if (d2 >= bd) continue;
      let led = false;
      for (let j = 0; j < this.cap && !led; j++) led = this.mode[j] !== MODE.FREE && this.leader[j] === i && this.leaderGen[j] === this.gen[i];
      if (led) continue;
      best = i;
      bd = d2;
    }
    if (best < 0) return false;
    const i = best;
    const occ = this.nav && this.nav.occupancy;
    if (this.waitKey[i] >= 0 && occ) occ.crossWait(this.waitKey[i], -1);
    this.waitKey[i] = NONE;
    if (this.lane[i] >= 0) this.laneCnt[this.lane[i]]--;
    this.lane[i] = NONE;
    this.nudge[i] = this.shift[i] = this.squeezeT[i] = 0;
    this.carNear[i] = this.carHold[i] = 0;
    const res = applyRole(this.rec, i * STRIDE, f.role, reseed(this._lookRng, seedFrom('role', f.key)), { temp: this.weather.temp });
    this.role[i] = f.role;
    this.pin[i] = 1;
    this.act[i] = res.act;
    this.arms[i] = res.arms;
    this.mode[i] = MODE.IDLE;
    this.why[i] = f.type;
    this.timer[i] = 1e9;
    this.takePlace(i, f, 0);
    return true;
  }

  /** Sitting, waiting at a stop, standing on a square: until the time runs out, then walk off. */
  _still(i, dt) {
    if (this.role[i] === ROLE.QUEUER && this.fixedId[i] >= 0 && this._toPlace(i, dt)) return;
    this.v[i] = 0;
    turnTo(this, i, this.tyaw[i], dt * 2);
    this.timer[i] -= dt;
    if (((this._frame + i) & 127) === 0) this.headT[i] = (this.rng.next() - 0.5) * (this.why[i] === WHY.STOP ? 1.2 : 0.7);
    if (this.timer[i] > 0) return;
    // a figure of a scene whose time is up becomes a passer-by again
    this.pin[i] = 0;
    this.act[i] = 0;
    this.role[i] = 0;
    if (this.mode[i] === MODE.SIT) {
      // stand up first
      this.sit[i] = Math.max(0, this.sit[i] - dt * 1.2);
      if (this.sit[i] > 0) return;
      if (this.seatTile[i] && this.places) this.places.freeSeat(this.seatTile[i], this.seat[i] >> 2, this.seat[i] & 3);
      this.seatTile[i] = null;
    }
    if (this.fixedId[i] >= 0) {
      const f = this._fixedList[this.fixedId[i]];
      if (f && f.agent === i) f.agent = NONE;
      this.fixedId[i] = NONE;
    }
    // walk off to the nearest lane
    const wd = this.walk.nearest(this.x[i], this.z[i], 120, _whit);
    if (wd < 0 || this._laneOf[wd >> 1] < 0) {
      this.release(i);
      return;
    }
    const dir = this.rng.next() < 0.5 ? 1 : 0;
    const wdj = wd | dir;
    const len = this.walk.length(wdj);
    const s = dir ? len - _whit.s : _whit.s;
    const lat = this._clampLat(wdj, this._keepRight(wdj, this.rng.next()));
    this.arms[i] = this.armsWalk[i];
    this.sit[i] = 0;
    this._startJoin(i, wdj, Math.max(0, Math.min(len, s)), lat);
  }

  /** Straight walks: out of a door to the pavement, across a square, off a bench. */
  _straight(i, dt) {
    const dx = this.tx[i] - this.x[i];
    const dz = this.tz[i] - this.z[i];
    const d = hyp(dx, dz);
    const vT = Math.min(this.vPref[i], 0.4 + d * 0.8);
    this.v[i] = Math.min(vT, this.v[i] + 1.2 * dt);
    // the player and the others: wait rather than walk through
    if (d > 0.01) {
      this.hx[i] = dx / d;
      this.hz[i] = dz / d;
    }
    if ((this._frame + i) % 3 === 0) this._avoid(i, 0, 9, this.v[i]);
    if (this.vCap[i] < this.v[i] && this.blocked[i] < 4) this.v[i] = this.vCap[i];
    this.blocked[i] = this.v[i] < 0.05 ? this.blocked[i] + dt : 0;
    const step = this.v[i] * dt;
    if (d <= step + 0.02) {
      if (this.mode[i] === MODE.LEAVE) {
        this.release(i);
        return;
      }
      this._placeWalker(i, this.joinWd[i], this.joinS[i], this.baseLat[i]);
      this.joinWd[i] = NONE;
      return;
    }
    this.x[i] += (dx / d) * step;
    this.z[i] += (dz / d) * step;
    this.y[i] = this._heightAt(this.x[i], this.z[i]);
    turnTo(this, i, Math.atan2(-dx, -dz), dt * 4);
  }

  /** Take people away where there are too many, out of sight. */
  _despawnSurplus() {
    let over = this.count - (this.expected + this.expectedFixed) * 1.12 - 4;
    let budget = over > 0 ? Math.ceil(over / 4) : 0;
    for (let i = 0; i < this.cap; i++) {
      if (this.mode[i] !== MODE.WALK || this.leader[i] >= 0) continue;
      const ln = this.lane[i];
      // (a guided group or a school class is many on one lane by design: it goes only when the whole street
      // holds too many, and then whole)
      const guide = this.kind[i] === KIND.GUIDE;
      const surplus = ln < 0 || (!guide && this.laneCnt[ln] > this.laneExp[ln] * 1.35 + 1 && this.rng.next() < 0.5);
      if (!(surplus || budget > 0)) continue;
      if (this.visible(this.x[i], this.y[i], this.z[i])) continue;
      if (!surplus && this.rng.next() > 0.3) continue;
      if (guide) {
        // (no more people than the street has too many, so that the count does not dip)
        const n = this._releaseGroup(i, ln < 0 ? 1e9 : over);
        over -= n;
        budget -= n;
        continue;
      }
      // the followers walk on alone (they detach when their leader is gone)
      this.release(i);
      budget--;
      over--;
    }
  }

  /**
   * Take a leader and all who follow away, if none of them is in sight and they are no more than `max`;
   * returns how many went (0: none).
   */
  _releaseGroup(lead, max) {
    const g = this.gen[lead];
    let size = 1;
    for (let j = 0; j < this.cap; j++) {
      if (this.mode[j] === MODE.FREE || this.leader[j] !== lead || this.leaderGen[j] !== g) continue;
      if (this.visible(this.x[j], this.y[j], this.z[j])) return 0;
      size++;
    }
    if (size > max) return 0;
    let n = 1;
    for (let j = 0; j < this.cap; j++) {
      if (this.mode[j] === MODE.FREE || this.leader[j] !== lead || this.leaderGen[j] !== g) continue;
      this.release(j);
      n++;
    }
    this.release(lead);
    return n;
  }

  /* ------------------------------------------------------------------------------------------- sound */

  _sound(dt) {
    const A = this.ctx.audio;
    if (!A || this._soundFailed) return;
    try {
      // the murmur of the crowd: how many people within 25 m of the listener
      let n = 0;
      let nearest = 0;
      for (let i = 0; i < this.cap; i++) {
        if (this.mode[i] === MODE.FREE) continue;
        const d2 = (this.x[i] - this.camX) ** 2 + (this.z[i] - this.camZ) ** 2;
        if (d2 < 625) n++;
        if (d2 < 144 && this.v[i] > 0.4 && nearest < 6) {
          // footsteps of the nearest walkers, on each heel strike
          const ph = this.phase[i];
          const S = strideOf(this.rec[i * STRIDE + L.H], this.v[i], this.rec[i * STRIDE + L.SEED], this.rec[i * STRIDE + L.OLD], this.rec[i * STRIDE + L.CHILD], this.stepK);
          const prev = ph - (dt * this.v[i]) / S;
          if ((prev < 0 && ph >= 0) || (prev < 0.5 && ph >= 0.5)) {
            nearest++;
            if (typeof A.playAt === 'function' && this._stepBudget > 0) {
              this._stepBudget--;
              const at = this._stepAt;
              at.x = this.x[i];
              at.y = this.y[i];
              at.z = this.z[i];
              const o = this._stepOpt;
              o.gain = o.volume = 0.25 + 0.15 * Math.min(1, this.v[i] / 1.6);
              o.wet = this.weather.rain > 0.05;
              o.snow = this.weather.snow > 0.1;
              // what is underfoot, by the kind of place (granite slabs of the main streets, gravel in the
              // gardens, setts and stone of the squares, asphalt elsewhere)
              const zl = this.lane[i] >= 0 ? this.laneZone[this.lane[i]] : ZONE.NONE;
              o.surface = this.cursors[i].onStep ? 'asphalt' : STEP_SURFACE[zl] || 'asphalt';
              A.playAt('people.step', at, o);
            }
          }
        }
      }
      this._stepBudget = Math.min(8, this._stepBudget + dt * 8);
      const level = Math.min(1, n / 40);
      this._ear.x = this.camX;
      this._ear.y = this.camY;
      this._ear.z = this.camZ;
      if (typeof A.loopOn === 'function') {
        if (!this._murmur && level > 0.02) {
          this._murmur = A.loopOn('people.crowd', this._earFn, { gain: 0, volume: 0, follow: true }) || null;
          this._murmurLevel = 0;
        }
        if (this._murmur && Math.abs(level - this._murmurLevel) > 0.02) {
          this._murmurLevel = level;
          setGain(this._murmur, level);
        }
      }
    } catch (err) {
      this._soundFailed = true;
      console.warn('[pedestrians] sound disabled:', err && err.message);
    }
  }

  /* -------------------------------------------------------------------------------------------- draw */

  /**
   * Fill the renderer's buffers with what the camera can see.
   * @param {import('./render.js').PeopleRenderer} R
   */
  draw(R) {
    // figures drawn by others after this (riders.js) share the buffers
    const n = this.count + (this.extraFigures || 0);
    for (const l of R.lods) {
      l.reserve(Math.min(n, l === R.lods[0] ? 96 : n));
      l.count = 0;
    }
    R.shadows.reserve(n);
    R.shadows.count = 0;
    R.umbrellas.reserve(64);
    R.umbrellas.count = 0;
    const near = this.lodNear || 18;
    const mid = this.lodMid || 60;
    const far = Math.max(mid, this.lodFar || 140);
    const D = this.drawDist;
    if (R.step) R.step.value = this.stepK;
    const rainLean = 0.05 * Math.min(1, Math.max(0, (this.weather.rain - 0.1) * 4));
    const rec = this.rec;
    const s = this._sphere;
    const lod0Cap = R.lods[0].capacity;
    const shD = Math.min(D, 90);
    let drawn = 0;
    for (let i = 0; i < this.cap; i++) {
      if (this.mode[i] === MODE.FREE) continue;
      const dx = this.x[i] - this.camX;
      const dy = this.y[i] - this.camY;
      const dz = this.z[i] - this.camZ;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > D) continue;
      if (this._hasCam) {
        s.center.set(this.x[i], this.y[i] + 0.9, this.z[i]);
        s.radius = 1.2;
        if (!this._frustum.intersectsSphere(s)) continue;
      }
      let lod = d < near ? 0 : d < mid ? 1 : d < far ? 2 : 3;
      if (lod === 0 && R.lods[0].count >= lod0Cap) lod = 1;
      const l = R.lods[lod];
      if (l.count >= l.capacity) continue;
      const o = i * STRIDE;
      const out = l.data;
      const p = l.count * STRIDE;
      for (let k = 0; k < STRIDE; k++) out[p + k] = rec[o + k];
      out[p + L.X] = this.x[i];
      out[p + L.Y] = this.y[i];
      out[p + L.Z] = this.z[i];
      out[p + L.YAW] = this.yaw[i];
      if (lod < 2 && this.steps.ready[i] === 1) this.steps.write(i, out, p, this.x[i], this.y[i], this.z[i], this.yaw[i]);
      out[p + L.PHASE] = this.phase[i];
      out[p + L.SPEED] = this.mode[i] === MODE.SIT ? 0 : this.v[i];
      out[p + L.SIT] = this.act[i] > 0 ? this.act[i] : this.mode[i] === MODE.SIT ? this.sit[i] : 0;
      out[p + L.HEAD] = this.head[i];
      const arms = this.arms[i];
      out[p + L.ARMS] = arms;
      // in rain, who walks without an umbrella leans into it
      if (rainLean > 0 && (arms & 15) !== ARM.UMBRELLA) out[p + L.LEAN] = rec[o + L.LEAN] + rainLean * Math.min(1, this.v[i]);
      // a phone held up or at the ear is drawn in the right hand, whatever the look said
      const ra = arms & 15;
      // (a barker's raised hand holds a megaphone, not a phone)
      if ((ra === ARM.PHONE || ra === ARM.EAR || ra === ARM.PHOTO) && this.role[i] !== ROLE.BARKER) out[p + L.FLAGS] = rec[o + L.FLAGS] | FEAT.PHONE;
      out[p + L.FADE] = d > D - 15 ? Math.max(0, (D - d) / 15) : 1;
      l.count++;
      drawn++;
      if (d < shD && R.shadows.count < R.shadows.capacity) {
        const sh = R.shadows.data;
        const q = R.shadows.count * 4;
        sh[q] = this.x[i];
        sh[q + 1] = this.y[i];
        sh[q + 2] = this.z[i];
        sh[q + 3] = (this.mode[i] === MODE.SIT ? 0.4 : 0.3) * (rec[o + L.H] / 1.75);
        R.shadows.count++;
      }
      if (this.umb[i] >= 0 && this.mode[i] !== MODE.SIT && d < 120 && R.umbrellas.count < R.umbrellas.capacity) writeUmbrellaRec(R.umbrellas, out, p, this.umb[i]);
    }
    this.drawn = drawn;
  }

  /** People within `r` of a point: agent indices into `out` (an Int32Array or array); returns the count. */
  near(x, z, r, out) {
    let n = 0;
    const r2 = r * r;
    for (let i = 0; i < this.cap && n < out.length; i++) {
      if (this.mode[i] === MODE.FREE) continue;
      const dx = this.x[i] - x;
      const dz = this.z[i] - z;
      if (dx * dx + dz * dz <= r2) out[n++] = i;
    }
    return n;
  }

  stats() {
    let lanesExp = 0;
    for (let q = 0; q < this.nLanes; q++) lanesExp += this.laneExp[q];
    return {
      agents: this.count,
      drawn: this.drawn || 0,
      expected: Math.round(lanesExp + this.expectedFixed),
      lanes: this.nLanes,
      spawned: this.spawned,
      removed: this.removed,
      crossed: this.crossed.join('/'),
      crossedOnRed: this.crossedOnRed,
      decidedGreenRed: this.decided.join('/'),
      carProbes: this.carProbes,
      carSteps: this.carSteps,
      ...this.statsN,
      scenes: this.scenes ? this.scenes.stats() : null,
      dogs: this.dogs ? this.dogs.n : 0,
    };
  }

  dispose() {
    this.reset();
    if (this.scenes) this.scenes.dispose();
    for (const f of this._offs) if (typeof f === 'function') f();
    const h = this._murmur;
    if (h) {
      try {
        if (typeof h.stop === 'function') h.stop();
        else if (typeof h === 'function') h();
      } catch (err) {
        /* ignore */
      }
    }
    this._murmur = null;
  }
}

/** Set the level of a sound handle of `ctx.audio`, whatever shape the audio system gives it. */
function setGain(h, v) {
  if (typeof h.setGain === 'function') h.setGain(v);
  else if (typeof h.setVolume === 'function') h.setVolume(v);
  else if (h.gain && typeof h.gain.setTargetAtTime === 'function') h.gain.setTargetAtTime(v, 0, 0.5);
  else if (h.gain && 'value' in h.gain) h.gain.value = v;
  else if ('gain' in h && typeof h.gain === 'number') h.gain = v;
  else if ('volume' in h) h.volume = v;
}

/** Within this of the player or the camera the heads of walkers turn to sights and shop windows (metres, squared). */
const LOOK_SEEN2 = 45 * 45;

/** A glance at the player: from how far anyone may give one, and within which nobody fails to (metres, squared; estimates). */
const GLANCE_FAR2 = 5.5 * 5.5;
const GLANCE_SURE2 = 1.8 * 1.8;

/** A number 0..1 from two whole numbers (who and when): for what must not use up the crowd's random numbers. */
export function hash01(a, b) {
  let h = (Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca6b)) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d) >>> 0;
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39) >>> 0;
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/**
 * How far the head turns (radians, the way the body's yaw counts) to look at a point `(dx, dz)` away from a body that faces `yaw`: most of the way,
 * the eyes do the rest; NaN when the point lies behind the shoulder, where nobody turns the head to while walking on.
 */
export function headTurn(dx, dz, yaw) {
  let rel = Math.atan2(-dx, -dz) - yaw;
  rel -= Math.round(rel / (2 * Math.PI)) * 2 * Math.PI;
  if (!(rel > -1.3 && rel < 1.3)) return NaN;
  return Math.max(-1.05, Math.min(1.05, rel * 0.9));
}

/** Turn the body yaw of agent `i` towards `target` by at most `rate` radians. */
/**
 * How fast a body turns, rad/s: walking (a corner takes two steps, on which the feet step round: gait.js) and standing. scripts/people/gait-measure.mjs
 * walks its scripts with the same numbers.
 */
export const TURN_WALK = 2.2;
export const TURN_STAND = 1.8;

/** Turn the body of `i` towards `target` by at most `rate`; `fast`: the rate for more than a quarter turn (nobody walks backwards round a corner). */
function turnTo(cr, i, target, rate, fast = rate) {
  let d = target - cr.yaw[i];
  d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
  if (d > 1.6 || d < -1.6) rate = fast;
  cr.yaw[i] += d > rate ? rate : d < -rate ? -rate : d;
}

/** The umbrella in the right hand of the figure record at `p` of `data`. */
function writeUmbrellaRec(U, data, p, colour) {
  const k = data[p + L.H] / 1.75;
  const yaw = data[p + L.YAW];
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const bx = 0.07 * k;
  const by = 1.2 * k;
  const bz = -0.3 * k;
  const u = U.count * 8;
  U.data[u] = data[p + L.X] + c * bx + s * bz;
  U.data[u + 1] = data[p + L.Y] + by;
  U.data[u + 2] = data[p + L.Z] - s * bx + c * bz;
  U.data[u + 3] = yaw;
  U.data[u + 4] = -0.12;
  U.data[u + 5] = 0.05;
  U.data[u + 6] = colour;
  U.data[u + 7] = data[p + L.FADE];
  U.count++;
}
