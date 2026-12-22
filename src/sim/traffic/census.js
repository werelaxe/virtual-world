/**
 * Street census: how many cars a named street holds and how fast they move, measured headless on the real
 * street graph and compared with life.md §3.4. No rendering, no three.js.
 *
 * ```js
 * const row = measureStreet(nav, STREETS[0], 13, { toWorld: (lat, lon) => ({ x, z }) });
 * // row.k: cars per 100 m of lane on the street within 200 m of the walker, row.want: the life.md number,
 * // row.perKm / row.movingPerKm: cars and cars under way per km of street, row.speed: their mean speed, km/h,
 * // row.gap: the longest time, seconds, without a vehicle under way within 120 m of the walker
 * console.log(formatCensus(rows));
 * ```
 *
 * The walker stands at the kerb of the street and looks along it; the simulation runs round them exactly as the
 * traffic system runs it round the player (radius, cap, view cone, arrival fill), `warm` seconds first, then
 * `span` seconds sampled once a second. `tests/traffic.census.mjs` prints the whole table.
 */
import { TrafficSim, WHY } from './sim.js';
import { laneDensityAt, carFactor } from './clock.js';
import { DE, EDGE } from '../nav/const.js';

/**
 * The streets of the census: every class of street of the centre. `lat, lon` is a point on the street; the
 * stretch measured is the street of that name within `half` metres of it.
 */
export const STREETS = Object.freeze([
  { id: 'nevsky-kazan', name: 'Невский проспект', lat: 59.93539, lon: 30.32562, what: 'Nevsky at the Kazan Cathedral (N1)' },
  { id: 'nevsky-n2', name: 'Невский проспект', lat: 59.93184, lon: 30.35422, what: 'Nevsky between Liteyny and Vosstaniya (N2)' },
  { id: 'nevsky-old', name: 'Невский проспект', lat: 59.92642, lon: 30.37736, what: 'Old Nevsky (N3, tier B)' },
  { id: 'liteyny', name: 'Литейный проспект', lat: 59.94344, lon: 30.34845, what: 'Liteyny' },
  { id: 'vladimirsky', name: 'Владимирский проспект', lat: 59.93057, lon: 30.34766, what: 'Vladimirsky' },
  { id: 'sadovaya', name: 'Садовая улица', lat: 59.92884, lon: 30.32284, what: 'Sadovaya towards Sennaya' },
  { id: 'ligovsky', name: 'Лиговский проспект', lat: 59.92429, lon: 30.35652, what: 'Ligovsky south of Kuznechny' },
  { id: 'moskovsky', name: 'Московский проспект', lat: 59.91756, lon: 30.31811, what: 'Moskovsky at Technological Institute' },
  { id: 'kamennoostrovsky', name: 'Каменноостровский проспект', lat: 59.96147, lon: 30.31569, what: 'Kamennoostrovsky' },
  { id: 'bolshoy-ps', name: 'Большой проспект П.С.', lat: 59.95964, lon: 30.30210, what: 'Bolshoy of the Petrograd side' },
  { id: 'sredny-vo', name: 'Средний проспект В.О.', lat: 59.94348, lon: 30.27959, what: 'Sredny of Vasilievsky' },
  { id: 'dvortsovaya-nab', name: 'Дворцовая набережная', lat: 59.94146, lon: 30.31364, what: 'Palace Embankment at the Winter Palace' },
  { id: 'universitetskaya-nab', name: 'Университетская набережная', lat: 59.93923, lon: 30.29837, what: 'University Embankment' },
  { id: 'fontanka', name: 'набережная реки Фонтанки', lat: 59.92877, lon: 30.33542, what: 'Fontanka embankment' },
  { id: 'moika', name: 'набережная реки Мойки', lat: 59.93906, lon: 30.31962, what: 'Moika embankment' },
  { id: 'griboedov', name: 'набережная канала Грибоедова', lat: 59.93117, lon: 30.32102, what: 'Griboyedov canal embankment' },
  { id: 'gorokhovaya', name: 'Гороховая улица', lat: 59.92973, lon: 30.32021, what: 'Gorokhovaya' },
  { id: 'marata', name: 'улица Марата', lat: 59.92615, lon: 30.35222, what: 'Marata' },
  { id: 'rubinshteina', name: 'улица Рубинштейна', lat: 59.92992, lon: 30.34447, what: 'Rubinstein' },
  { id: 'bolshaya-morskaya', name: 'Большая Морская улица', lat: 59.93372, lon: 30.31228, what: 'Bolshaya Morskaya' },
  { id: 'bolshaya-konyushennaya', name: 'Большая Конюшенная улица', lat: 59.93699, lon: 30.32283, what: 'Bolshaya Konyushennaya' },
  { id: 'grafsky', name: 'Графский переулок', lat: 59.93076, lon: 30.34465, what: 'Grafsky lane (quiet)' },
  { id: 'repina', name: 'улица Репина', lat: 59.94138, lon: 30.28910, what: 'Repina street (quiet)' },
  { id: 'palace-bridge', name: 'Дворцовый мост', lat: 59.94116, lon: 30.30800, what: 'Palace Bridge' },
  { id: 'trinity-bridge', name: 'Троицкий мост', lat: 59.94878, lon: 30.32757, what: 'Trinity Bridge' },
  { id: 'liteyny-bridge', name: 'Литейный мост', lat: 59.95128, lon: 30.34946, what: 'Liteyny Bridge' },
]);

/** The hours of the census (life.md §2.3: morning peak, midday, evening peak, late evening, dead of night). */
export const HOURS = Object.freeze([8.5, 13, 18.5, 22, 3]);
/** A Wednesday in March: month factor 1, no drawbridge season. */
export const CENSUS_DAY = 70;

const D2R = Math.PI / 180;
const _E = new Int32Array(1024);
const _S = { x: 0, y: 0, z: 0, hx: 0, hz: 0 };

/**
 * The directed edges of the named street whose middle is within `half` metres of (x, z).
 * @returns {{des: number[], laneM: number, len: number, hx: number, hz: number, px: number, pz: number}} the
 * edges, their car-lane metres, the length of the street they cover (the longer carriageway), the heading of
 * the street at the point and the point snapped onto it
 */
export function streetStretch(g, name, x, z, half = 200) {
  const n = g.edgesInRadius(x, z, half + 60, _E, 3);
  const des = [];
  let laneM = 0;
  const lenBy = [0, 0];
  let best = Infinity;
  let hx = 0;
  let hz = -1;
  let px = x;
  let pz = z;
  for (let i = 0; i < n; i++) {
    const e = _E[i];
    if (g.nameOf(e) !== name) continue;
    if (g.edgeFlags[e] & (EDGE.PRIVATE | EDGE.GATED)) continue;
    for (let dir = 0; dir < 2; dir++) {
      const de = 2 * e + dir;
      if (!(g.deFlags[de] & DE.PUBLIC) || !(g.deFlags[de] & DE.DRIVE)) continue;
      const lanes = g.carLanes(de);
      if (lanes <= 0) continue;
      const mid = (g.laneStart(de) + g.laneEnd(de)) / 2;
      g.sample(de, mid, 0, _S, 1);
      const d = Math.hypot(_S.x - x, _S.z - z);
      if (d > half) continue;
      des.push(de);
      laneM += lanes * g.edgeLen[e];
      // which carriageway: by the heading against the first edge found
      if (des.length === 1 || d < best) {
        if (d < best) {
          best = d;
          hx = _S.hx;
          hz = _S.hz;
          px = _S.x;
          pz = _S.z;
        }
      }
    }
  }
  // length of street covered: the longer of the two directions
  for (const de of des) {
    g.sample(de, g.edgeLen[de >> 1] / 2, 0, _S, 1);
    lenBy[_S.hx * hx + _S.hz * hz >= 0 ? 0 : 1] += g.edgeLen[de >> 1];
  }
  return { des, laneM, len: Math.max(lenBy[0], lenBy[1]), hx, hz, px, pz };
}

/** Distance from a point to the axis of an edge, metres. */
function edgeDistance(g, e, x, z) {
  let best = Infinity;
  for (let v = g.edgeV0[e], v1 = g.edgeV0[e + 1] - 1; v < v1; v++) {
    const ax = g.vx[v];
    const az = g.vz[v];
    const dx = g.vx[v + 1] - ax;
    const dz = g.vz[v + 1] - az;
    const l2 = dx * dx + dz * dz;
    let t = l2 > 0 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best) best = d;
  }
  return best;
}

/**
 * Where the walker of a census stands: on the pavement to the right of the carriageway at the stretch's point,
 * moved along the street until no roadway of any kind (a side street, a yard entry) is under their feet: cars
 * stop for a person in their way, and would be counted standing for it.
 * @returns {{x: number, z: number}}
 */
export function walkerSpot(g, st) {
  const out = { x: st.px - st.hz * 7, z: st.pz + st.hx * 7 };
  for (let k = 0; k < 21; k++) {
    // 0, +6, -6, +12, ... metres along the street
    const along = (k & 1 ? 1 : -1) * ((k + 1) >> 1) * 6;
    const cx = st.px + st.hx * along;
    const cz = st.pz + st.hz * along;
    for (const side of [7, 5.5, 9, 4.5]) {
      const x = cx - st.hz * side;
      const z = cz + st.hx * side;
      const n = g.edgesInRadius(x, z, 12, _E, 1);
      let clear = true;
      for (let i = 0; i < n && clear; i++) {
        const e = _E[i];
        const w = g.edgeWidth[e] > 0 ? g.edgeWidth[e] : 6;
        if (edgeDistance(g, e, x, z) < w / 2 + 1) clear = false;
      }
      if (clear) {
        out.x = x;
        out.z = z;
        return out;
      }
    }
  }
  return out;
}

/**
 * The life.md number for a stretch: cars per 100 m of lane (lane-metre weighted over its edges) at an hour.
 * @returns {number}
 */
export function stretchTarget(g, des, hour, day) {
  const f = carFactor(hour, day, undefined);
  let sum = 0;
  let laneM = 0;
  for (const de of des) {
    const m = g.carLanes(de) * g.edgeLen[de >> 1];
    sum += m * laneDensityAt(g, de >> 1, f);
    laneM += m;
  }
  return laneM > 0 ? sum / laneM : 0;
}

/**
 * Run the traffic round a walker on a street and count.
 * @param {Object} nav `createNav(...)`
 * @param {{name: string, lat: number, lon: number}} street
 * @param {number} hour
 * @param {Object} opts `toWorld(lat, lon) -> {x, z}` (required), `day`, `seed`, `capacity` 300, `radius` 400,
 *   `density` 1, `warm` 60 s, `span` 300 s, `dt` 0.05, `half` 200 m, `gapR` 120 m, `setup(sim)`,
 *   `each(sim, t)` (called every step, e.g. to drive other systems)
 */
export function measureStreet(nav, street, hour, opts) {
  const g = nav.streets;
  const day = opts.day ?? CENSUS_DAY;
  const half = opts.half ?? 200;
  const gapR = opts.gapR ?? 120;
  const dt = opts.dt ?? 0.05;
  const warm = opts.warm ?? 60;
  const span = opts.span ?? 300;
  const p0 = opts.toWorld(street.lat, street.lon);
  const st = streetStretch(g, street.name, p0.x, p0.z, half);
  if (!st.des.length) throw new Error(`census: no street "${street.name}" at ${street.lat}, ${street.lon}`);
  // the walker: on the pavement, looking along the street
  const spot = walkerSpot(g, st);
  const wx = spot.x;
  const wz = spot.z;
  const sim = new TrafficSim(nav, { seed: opts.seed ?? 5, capacity: opts.capacity ?? 300 });
  const half_ = Math.atan(Math.tan(35 * D2R) * (16 / 9));
  const tanH = Math.tan(half_);
  const padH = 4 / Math.cos(half_);
  sim.isVisible = (x, y, z) => {
    const dx = x - wx;
    const dz = z - wz;
    const d = Math.hypot(dx, dz);
    if (d > 250) return false;
    if (d < 4) return true;
    const along = dx * st.hx + dz * st.hz;
    const side = Math.abs(-dx * st.hz + dz * st.hx);
    return along > -4 && side < along * tanH + padH;
  };
  nav.signals.time = day * 86400 + hour * 3600;
  nav.occupancy.time = 0;
  sim.setClock(hour, day, { rain: 0 }, opts.density ?? 1, { lowBeams: hour > 18 || hour < 7 });
  sim.setArea(wx, wz, opts.radius ?? 400);
  sim.setPlayer(wx, 0.15, wz, true);
  if (opts.setup) opts.setup(sim);
  const on = new Uint8Array(g.edgeCount * 2);
  for (const de of st.des) on[de] = 1;
  let t = 0;
  let stepMs = 0;
  let steps = 0;
  const run = (sec) => {
    const n = Math.round(sec / dt);
    for (let i = 0; i < n; i++) {
      nav.signals.time += dt;
      nav.occupancy.time += dt;
      const t0 = performance.now();
      sim.step(dt);
      stepMs += performance.now() - t0;
      steps++;
      t += dt;
      if (opts.each) opts.each(sim, t);
    }
  };
  const count = (out) => {
    let all = 0;
    let moving = 0;
    let v = 0;
    let near = 0;
    let nearAny = 0;
    for (const c of sim.cars) {
      const d = Math.hypot(c.x - wx, c.z - wz);
      if (d < gapR && c.v > 1.5) {
        nearAny++;
        if (on[c.cur.de]) near++;
      }
      if (!on[c.cur.de]) continue;
      all++;
      v += c.v;
      if (c.v > 1) moving++;
    }
    out.all = all;
    out.moving = moving;
    out.v = v;
    out.near = near;
    out.nearAny = nearAny;
    return out;
  };
  const s = { all: 0, moving: 0, v: 0, near: 0, nearAny: 0 };
  // arrival: the street 5 s after the walker appeared
  run(5);
  count(s);
  const at5 = s.all;
  run(Math.max(0, warm - 5));
  let sumAll = 0;
  let sumMoving = 0;
  let sumV = 0;
  let n = 0;
  let gap = 0;
  let gapMax = 0;
  let gapAny = 0;
  let gapAnyMax = 0;
  let minAll = Infinity;
  let maxAll = 0;
  const whys = new Float64Array(16);
  for (let k = 0; k < span; k++) {
    run(1);
    count(s);
    sumAll += s.all;
    sumMoving += s.moving;
    sumV += s.v;
    n++;
    minAll = Math.min(minAll, s.all);
    maxAll = Math.max(maxAll, s.all);
    gap = s.near > 0 ? 0 : gap + 1;
    gapAny = s.nearAny > 0 ? 0 : gapAny + 1;
    gapMax = Math.max(gapMax, gap);
    gapAnyMax = Math.max(gapAnyMax, gapAny);
    for (const c of sim.cars) if (on[c.cur.de] && c.v < 0.3) whys[c.why]++;
  }
  const want = stretchTarget(g, st.des, hour, day) * (opts.density ?? 1);
  const laneHm = st.laneM / 100;
  const km = st.len / 1000;
  const why = {};
  for (const key of Object.keys(WHY)) if (whys[WHY[key]] > 0) why[key] = +(whys[WHY[key]] / n).toFixed(1);
  const row = {
    id: street.id,
    name: street.name,
    hour,
    lanes: +(st.laneM / Math.max(1, st.len)).toFixed(1),
    len: Math.round(st.len),
    want: +want.toFixed(2),
    k: +(sumAll / n / laneHm).toFixed(2),
    ratio: want > 0 ? +(sumAll / n / laneHm / want).toFixed(2) : 0,
    k5: +(at5 / laneHm).toFixed(2),
    wantCars: +(want * laneHm).toFixed(1),
    cars: +(sumAll / n).toFixed(1),
    minCars: minAll,
    maxCars: maxAll,
    perKm: +(sumAll / n / km).toFixed(0),
    movingPerKm: +(sumMoving / n / km).toFixed(0),
    wantPerKm: +((want * laneHm) / km).toFixed(0),
    speed: sumAll > 0 ? +((sumV / sumAll) * 3.6).toFixed(0) : 0,
    gap: gapMax,
    gapAny: gapAnyMax,
    standing: why,
    simCars: sim.cars.length,
    simTarget: sim.target,
    stuck: sim.stats.stuck,
    stepMs: +(stepMs / Math.max(1, steps)).toFixed(3),
  };
  sim.dispose();
  return row;
}

const HH = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;

/**
 * The census as a text table: one line per street, per hour "cars per km have/want (ratio) speed".
 * @param {Object[]} rows of `measureStreet` @returns {string}
 */
export function formatCensus(rows) {
  const hours = [...new Set(rows.map((r) => r.hour))];
  const ids = [...new Set(rows.map((r) => r.id))];
  const cell = (r) => (r ? `${String(r.perKm).padStart(3)}/${String(r.wantPerKm).padEnd(3)} ${r.ratio.toFixed(2)} ${String(r.speed).padStart(2)}` : '').padEnd(17);
  const lines = [];
  lines.push(`${'street (car lanes)'.padEnd(28)}${hours.map((h) => `${HH(h)} per km have/want, ratio, km/h`.slice(0, 18).padEnd(19)).join('')}longest gap at 13:00, s (street/any)`);
  for (const id of ids) {
    const mine = rows.filter((r) => r.id === id);
    const first = mine[0];
    const mid = mine.find((r) => r.hour === 13) || first;
    lines.push(`${`${id} (${first.lanes})`.padEnd(28)}${hours.map((h) => `${cell(mine.find((r) => r.hour === h))}  `).join('')}${mid.gap}/${mid.gapAny}`);
  }
  // how many cells are within a third of the life.md number
  let ok = 0;
  let total = 0;
  for (const r of rows) {
    if (!(r.wantCars >= 1.5)) continue; // under a car and a half on the stretch: a count of 0 or 3 is chance
    total++;
    if (r.ratio >= 0.67 && r.ratio <= 1.34) ok++;
  }
  lines.push(`within a third of life.md 3.4: ${ok} of ${total} cells that should hold 1.5 cars or more`);
  return lines.join('\n');
}
