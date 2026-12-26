/**
 * Horse-drawn carriages (src/sim/carriages/): the gait (planted hooves, leg order, stride rates), the turnout
 * (wheels roll by the distance, the body trails at the wheelbase), the catalogue, the models, and on the real
 * street graph: stands, routes that never touch Nevsky, the service over an hour.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { HorseGait, strideFrequency, dutyFactor, legOffset, POSE } from '../src/sim/carriages/gait.js';
import { Turnout } from '../src/sim/carriages/turnout.js';
import { pickTurnout, horseFlags, vehicleFlags } from '../src/sim/carriages/catalog.js';
import { buildHorse } from '../src/sim/carriages/horse.js';
import { buildVehicle, TYPES, VTYPE, VPOSE, VP } from '../src/sim/carriages/vehicles.js';
import { packVehiclesData } from '../src/sim/carriages/pack.js';
import { onDuty, CarriageSim, STATE, RIDE } from '../src/sim/carriages/sim.js';
import { CarriageRouter, createPath } from '../src/sim/carriages/route.js';

const flat = () => 0;

/** Walk a horse straight north-east at `v` for `T` seconds; per frame: planted hooves and touch-downs. */
function run(v, T, dt = 1 / 60, seed = 0.37) {
  const g = new HorseGait(seed);
  const yaw = 0.7;
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const n = Math.round(T / dt);
  let slip = 0;
  const touch = [];
  const planted = [null, null, null, null];
  for (let k = 0; k <= n; k++) {
    const d = v * k * dt;
    g.update(k === 0 ? 0 : dt, fx * d, fz * d, yaw, v, flat);
    for (let i = 0; i < 4; i++) {
      const L = g.legs[i];
      if (g.contacts & (1 << i)) touch.push([k * dt, i]);
      if (L.stance) {
        if (planted[i]) slip = Math.max(slip, Math.hypot(L.wx - planted[i][0], L.wz - planted[i][1]));
        else planted[i] = [L.wx, L.wz];
      } else planted[i] = null;
    }
  }
  return { g, slip, touch };
}

describe('carriages: gait', () => {
  it('stride rates and duty factors follow life.md §5.2', () => {
    // walk 0.9-1.0 strides/s at 1.5-1.8 m/s, trot about 1.3 strides/s at 3.0-3.6 m/s
    expect(strideFrequency(1.6, 0)).toBeGreaterThan(0.85);
    expect(strideFrequency(1.8, 0)).toBeLessThan(1.05);
    expect(strideFrequency(3.3, 1)).toBeGreaterThan(1.2);
    expect(strideFrequency(3.3, 1)).toBeLessThan(1.42);
    expect(dutyFactor(0)).toBeGreaterThan(0.5); // a walk always has 2-3 feet on the ground
    expect(dutyFactor(1)).toBeLessThan(0.5); // a trot has moments of suspension
  });

  it('walk: four even beats in the lateral sequence LH, LF, RH, RF', () => {
    const offs = [0, 1, 2, 3].map((i) => legOffset(i, 0));
    // LH 0, LF 0.25, RH 0.5, RF 0.75
    expect(offs[2]).toBeCloseTo(0, 5);
    expect(offs[0]).toBeCloseTo(0.25, 5);
    expect(offs[3]).toBeCloseTo(0.5, 5);
    expect(offs[1]).toBeCloseTo(0.75, 5);
    const { touch } = run(1.65, 12);
    const seq = touch.filter(([t]) => t > 4).map(([, i]) => i);
    // the order repeats LH(2) -> LF(0) -> RH(3) -> RF(1)
    const next = { 2: 0, 0: 3, 3: 1, 1: 2 };
    let good = 0;
    for (let k = 1; k < seq.length; k++) if (seq[k] === next[seq[k - 1]]) good++;
    expect(good / (seq.length - 1)).toBeGreaterThan(0.95);
    // evenly spaced: about a quarter of a stride between beats
    const times = touch.filter(([t]) => t > 4).map(([t]) => t);
    const period = 1 / strideFrequency(1.65, 0);
    for (let k = 1; k < times.length; k++) expect(Math.abs(times[k] - times[k - 1] - period / 4)).toBeLessThan(period * 0.08);
  });

  it('trot: diagonal pairs land together, two beats per stride', () => {
    const { touch } = run(3.3, 12);
    const late = touch.filter(([t]) => t > 6);
    // group touch-downs within 40 ms
    const groups = [];
    for (const [t, i] of late) {
      const g = groups[groups.length - 1];
      if (g && t - g.t < 0.04) g.legs.push(i);
      else groups.push({ t, legs: [i] });
    }
    let diagonal = 0;
    for (const g of groups) {
      const s = g.legs.slice().sort().join('');
      if (s === '03' || s === '12') diagonal++; // LF+RH, RF+LH
    }
    expect(diagonal / groups.length).toBeGreaterThan(0.9);
    const period = 1 / strideFrequency(3.3, 1);
    for (let k = 1; k < groups.length; k++) expect(Math.abs(groups[k].t - groups[k - 1].t - period / 2)).toBeLessThan(period * 0.08);
  });

  it('hooves do not slide while on the ground (walk, trot, stopping, standing)', () => {
    expect(run(1.65, 10).slip).toBeLessThan(0.005);
    expect(run(3.3, 10).slip).toBeLessThan(0.005);
    expect(run(0, 40).slip).toBeLessThan(0.005);
  });

  it('a standing horse rests a hind leg after a while', () => {
    const { g } = run(0, 30);
    expect(g.legs[2].rest + g.legs[3].rest).toBeGreaterThan(0.5);
  });

  it('writes finite poses', () => {
    const { g } = run(1.7, 3);
    const out = new Float32Array(POSE);
    g.write(out, 0, { scale: 1, coat: 1, seed: 0.3, flags: 1, look0: [0, 0, 0, 0], look1: [0, 0, 0, 0] });
    for (const x of out) expect(Number.isFinite(x)).toBe(true);
  });
});

describe('carriages: turnout', () => {
  it('the wheels turn by the distance rolled; the body trails at the wheelbase', () => {
    const spec = pickTurnout(12.5, {});
    spec.type = VTYPE.LANDAU;
    const t = new Turnout(spec);
    const T = TYPES[VTYPE.LANDAU];
    const v = 2;
    const dt = 1 / 60;
    t.place(0, 0, 0, flat);
    let d = 0;
    let turns = 0;
    let prev = t.spin[0];
    for (let k = 1; k <= 600; k++) {
      d = v * k * dt;
      t.update(dt, 0, d, 0, v, flat);
      let ds = t.spin[0] - prev;
      if (ds < -Math.PI) ds += Math.PI * 2;
      turns += ds;
      prev = t.spin[0];
    }
    // rear wheel: angle = distance / radius
    expect(turns).toBeCloseTo(d / T.rRear, 1);
    // the rear axle is a wheelbase behind the front axle
    expect(Math.hypot(t.ax - t.rx, t.az - t.rz)).toBeCloseTo(T.wheelbase, 3);
    t.pack({});
    for (const x of t.vpose) expect(Number.isFinite(x)).toBe(true);
    for (const x of t.hpose) expect(Number.isFinite(x)).toBe(true);
  });

  it('cuts the corner: the rear axle follows inside the front on a bend', () => {
    const spec = pickTurnout(3.1, {});
    const t = new Turnout(spec);
    const R = 12;
    t.place(R, 0, 0, flat);
    let inner = Infinity;
    for (let k = 1; k <= 400; k++) {
      const a = (k / 400) * (Math.PI / 2);
      t.update(1 / 60, R * Math.cos(a), R * Math.sin(a), -a, 1.5, flat);
      if (k > 100) inner = Math.min(inner, R - Math.hypot(t.rx, t.rz));
    }
    expect(inner).toBeGreaterThan(0.05);
  });
});

describe('carriages: catalogue and models', () => {
  it('picks deterministically; a coach always has a pair; sleighs only on snow', () => {
    expect(pickTurnout(7.7, {})).toEqual(pickTurnout(7.7, {}));
    let coaches = 0;
    let sleighs = 0;
    let pairs = 0;
    for (let i = 0; i < 400; i++) {
      const s = pickTurnout(i * 1.37, {});
      if (s.type === VTYPE.COACH) {
        coaches++;
        expect(s.n).toBe(2);
      }
      if (s.type === VTYPE.SLEIGH) sleighs++;
      if (s.n === 2) pairs++;
      expect(horseFlags(s, 0) & 1).toBe(1);
      expect(vehicleFlags(s, { passengers: 2 }) & 1).toBe(1);
    }
    expect(sleighs).toBe(0);
    expect(coaches / 400).toBeGreaterThan(0.2);
    expect(coaches / 400).toBeLessThan(0.4);
    expect(pairs / 400).toBeGreaterThan(0.35);
    let snowSleighs = 0;
    for (let i = 0; i < 400; i++) if (pickTurnout(i * 1.37, { snow: true }).type === VTYPE.SLEIGH) snowSleighs++;
    expect(snowSleighs / 400).toBeGreaterThan(0.1);
  });

  it('builds the horse and the vehicles within the triangle budget, with sound normals', () => {
    for (const detail of [true, false]) {
      const h = buildHorse({ detail });
      const n = h.indices.length / 3;
      // (the close horse is for the three nearest turnouts, six animals at the most)
      expect(n).toBeLessThan(detail ? 16800 : 1900);
      expect(h.vertices.every(Number.isFinite)).toBe(true);
      const models = [0, 1, 2].map((t) => buildVehicle(t, { detail }));
      const packed = packVehiclesData(models);
      for (let t = 0; t < 3; t++) expect(packed.counts[t] / 3).toBeLessThan(detail ? 9000 : 5600);
      expect(packed.data.every(Number.isFinite)).toBe(true);
    }
  });

  it('has room for every field of the vehicle pose', () => {
    let max = 0;
    for (const v of Object.values(VP)) max = Math.max(max, v);
    expect(max + 4).toBeLessThanOrEqual(VPOSE);
  });
});

describe('carriages: hours, season, weather', () => {
  it('works 11-23 in summer, to 01:00 in the White Nights, 12-20 in winter; not in rain or hard frost', () => {
    expect(onDuty({ time: 14, dayOfYear: 172 })).toBe(true);
    expect(onDuty({ time: 0.5, dayOfYear: 172 })).toBe(true); // White Nights
    expect(onDuty({ time: 0.5, dayOfYear: 230 })).toBe(false);
    expect(onDuty({ time: 22.5, dayOfYear: 230 })).toBe(true);
    expect(onDuty({ time: 10, dayOfYear: 230 })).toBe(false);
    expect(onDuty({ time: 21, dayOfYear: 20 })).toBe(false);
    expect(onDuty({ time: 13, dayOfYear: 20 })).toBe(true);
    expect(onDuty({ time: 13, dayOfYear: 20, temperature: -20 })).toBe(false);
    expect(onDuty({ time: 14, dayOfYear: 172, rain: 0.8 })).toBe(false);
    expect(onDuty({ time: 14, dayOfYear: 172, rain: 0.1 })).toBe(true); // drizzle
  });
});

const FILE = fileURLToPath(new URL('../public/data/spb/nav.vwz', import.meta.url));
const MANIFEST = fileURLToPath(new URL('../public/data/spb/manifest.json', import.meta.url));
const have = existsSync(FILE) && existsSync(MANIFEST);

describe.skipIf(!have)('carriages on the real city', () => {
  let nav;
  let stops;
  beforeAll(async () => {
    const { buildNav } = await import('../src/sim/nav/build.js');
    const { createNav } = await import('../src/sim/nav.js');
    const bytes = readFileSync(FILE);
    const text = bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes).toString('utf8') : bytes.toString('utf8');
    nav = createNav(buildNav(JSON.parse(text)));
    const m = JSON.parse(readFileSync(MANIFEST, 'utf8'));
    stops = m.sim.carriages.stops.map((s) => ({ name: s.name, x: s.e, z: -s.n }));
  }, 60000);

  it('never routes along Nevsky Prospekt', () => {
    const g = nav.streets;
    const R = new CarriageRouter(g, nav.signals);
    for (let e = 0; e < g.edgeCount; e++) if (g.nameOf(e) === 'Невский проспект') expect(R.allowed[e]).toBe(0);
    // across Nevsky: from Kazanskaya street to Malaya Konyushennaya and back
    const sim = new CarriageSim(nav, { stops, seed: 1 });
    const path = createPath();
    for (const a of sim.stands) {
      for (const b of sim.stands) {
        expect(R.route(a.de, b.de, path)).toBe(true);
        for (let i = 0; i < path.count; i++) expect(g.nameOf(path.des[i] >> 1)).not.toBe('Невский проспект');
      }
    }
  });

  it('lays out the stands: Palace Square first, the Kazan stand on Kazanskaya street, at the kerb', () => {
    const sim = new CarriageSim(nav, { stops, seed: 1 });
    const g = nav.streets;
    expect(sim.stands.length).toBe(stops.length);
    expect(sim.stands[0].name).toMatch(/Дворцовая/);
    expect(sim.stands[0].at.length).toBe(4);
    const kazan = sim.stands.find((s) => /Казан/.test(s.name));
    expect(g.nameOf(kazan.de >> 1)).toBe('Казанская улица');
    for (const st of sim.stands) {
      expect(st.dist).toBeLessThan(160);
      // the right of the lane it stands on
      expect(st.kerb).toBeGreaterThan(g.laneOffset(st.de, st.lane));
    }
  });

  it('runs an hour: rides leave and come back, keep to their lane, stop at red lights, never on Nevsky', () => {
    const sim = new CarriageSim(nav, { stops, seed: 2 });
    const g = nav.streets;
    const env = { time: 14, dayOfYear: 172, rain: 0, temperature: 18 };
    sim.setFleet(8);
    sim.reset(env);
    const view = { x: -49, z: 14, simRadius: 1e9, walker: null };
    const dt = 0.1;
    let nevsky = 0;
    let offLane = 0;
    let ranRed = 0;
    const wasRed = new Map();
    for (let i = 0; i < 3600 / dt; i++) {
      nav.signals.time += dt;
      nav.occupancy.time += dt;
      sim.update(dt, env, view);
      for (const c of sim.carriages) {
        if (c.state !== STATE.DRIVE) continue;
        if (g.nameOf(c.cur.de >> 1) === 'Невский проспект') nevsky++;
        if (c.pull0 === 0 && c.arriveS < 0 && Math.abs(c.cur.offset) > 1e-6) offLane++;
        // standing at a red light: the nose behind the stop line
        if (c.red && c.v < 0.05) {
          wasRed.set(c.id, c.cur.de);
          if (c.cur.toStop() < -0.3) ranRed++;
        }
      }
    }
    const n = sim.counts();
    expect(n.departures).toBeGreaterThan(4);
    expect(n.arrivals).toBeGreaterThan(2);
    expect(n.routeFails).toBeLessThan(n.departures);
    expect(nevsky).toBe(0);
    expect(offLane).toBe(0);
    expect(ranRed).toBe(0);
    expect(wasRed.size).toBeGreaterThan(0);
    void RIDE;
  }, 120000);
});
