/** The rideable kick scooter: src/sim/scooter/ (rules, ride, model) and the parked rows of people/scenes.js. */
import { describe, it, expect } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { Motion } from '../src/player/motion.js';
import { Player } from '../src/core/player.js';
import { Events } from '../src/core/events.js';
import { ScooterRide, STAND, EYE_UP, PUSH, KERB_MAX } from '../src/sim/scooter/ride.js';
import { ScooterRules, inSeason } from '../src/sim/scooter/rules.js';
import { SCOOTER_ZONES } from '../src/cities/spb/scooterZones.js';
import { buildScooterModel } from '../src/sim/scooter/model.js';
import { SCOOTER } from '../src/sim/people/rig.js';
import { Scenes } from '../src/sim/people/scenes.js';
import { GEAR } from '../src/sim/people/gear.js';

/*
 * A stand-in street: roadway y 0; a pavement (0.15) north of z = -20; stairs of 0.15 x 0.3 up from z = -40; water
 * south of z = 30; a wall across x = 40.
 */
function heights(x, z) {
  if (z > 30) return -4;
  if (z < -40) return 0.15 + 0.15 * Math.min(10, Math.floor((-40 - z) / 0.3) + 1);
  return z < -20 ? 0.15 : 0;
}
function world(material = 'asphalt') {
  const info = {};
  return {
    ground: {
      heightAt: heights,
      surfaceAt(x, z) {
        info.y = heights(x, z);
        info.type = z > 30 ? 'water' : 'road';
        info.material = z > 30 ? 'water' : material;
        return info;
      },
      isLoaded: () => true,
    },
    collision: {
      resolve(a, b, r, h, out) {
        out.copy(b);
        if (out.x > 40 - r) out.x = 40 - r;
      },
      blocked: (x, z, r) => x + r > 40,
    },
  };
}
function rider({ x = 0, z = 0, yaw = 0, material, clearance } = {}) {
  const w = world(material);
  const events = new Events();
  const player = new Player({ camera: new PerspectiveCamera(), events, city: { waterLevel: -2.6 }, world: w });
  player.position.set(x, heights(x, z), z);
  player.yaw = yaw;
  const motion = new Motion({ player, world: w, city: { waterLevel: -2.6 }, emit: () => {} });
  const ride = new ScooterRide({ player, clearance });
  ride.start(yaw);
  const f = { moveX: 0, moveY: 0, jump: false };
  const go = (sec, input = {}, each) => {
    Object.assign(f, { moveX: 0, moveY: 0, jump: false }, input);
    for (let t = 0; t < sec - 1e-6; t += 1 / 60) {
      ride.drive(1 / 60, f, motion);
      if (each) each();
    }
  };
  return { player, motion, ride, go };
}
const E = Math.PI / 2;
const kmh = (r) => r.ride.v * 3.6;

describe('scooter: riding', () => {
  it('puts the eye on the deck', () => {
    const r = rider();
    expect(r.player.eyeOffset).toBe(0);
    r.go(1.5);
    expect(r.player.eyeOffset).toBeCloseTo(EYE_UP, 2);
    expect(r.player.position.length()).toBeLessThan(1e-6); // it does not creep
  });

  it('pulls away like a rental scooter, holds the limit, rolls to a stop, brakes in a few metres', () => {
    const r = rider({ x: -80, yaw: E });
    r.go(2, { moveY: 1 });
    expect(kmh(r)).toBeGreaterThan(6);
    expect(kmh(r)).toBeLessThan(13);
    r.go(6, { moveY: 1 });
    expect(kmh(r)).toBeCloseTo(20, 1);
    expect(Math.abs(r.player.position.z)).toBeLessThan(0.01);
    // coasting: still rolling after 4 s, standing within half a minute
    r.go(4);
    expect(kmh(r)).toBeGreaterThan(5);
    r.go(20);
    expect(r.ride.v).toBe(0);
    const b = rider({ x: -80, yaw: E });
    b.go(8, { moveY: 1 });
    const x0 = b.player.position.x;
    b.go(3, { moveY: -1 }, () => {});
    expect(b.ride.v).toBeLessThanOrEqual(0);
    expect(b.player.position.x - x0).toBeLessThan(6);
    // held on, it is rolled back slowly
    b.go(2, { moveY: -1 });
    expect(kmh(b)).toBeCloseTo(-0.6 * 3.6, 1);
  });

  it('slows down to a lower limit without a jerk and is pushed by foot where the motor is off', () => {
    const r = rider({ x: -150, yaw: E });
    r.go(8, { moveY: 1 });
    r.ride.limit = 15 / 3.6;
    let worst = 0;
    let v = r.ride.v;
    r.go(3, { moveY: 1 }, () => {
      worst = Math.max(worst, (v - r.ride.v) * 60);
      v = r.ride.v;
    });
    expect(kmh(r)).toBeCloseTo(15, 1);
    expect(worst).toBeLessThan(2);
    r.ride.motor = false;
    r.ride.limit = 0;
    r.go(6, { moveY: 1 });
    expect(r.ride.v).toBeCloseTo(PUSH, 1);
  });

  it('turns with A/D, the view with it, and towards the look; wider when faster; leans into the turn', () => {
    const r = rider({ x: -80, yaw: E });
    r.go(8, { moveY: 1 });
    const yaw0 = r.player.yaw;
    r.go(1, { moveY: 1, moveX: 1 });
    expect(r.player.yaw - yaw0).toBeGreaterThan(0.25);
    expect(r.player.yaw - r.ride.heading).toBeCloseTo(0, 1);
    expect(r.ride.lean).toBeGreaterThan(0.1);
    expect(r.ride.steer).toBeGreaterThan(0.02);
    const fast = r.ride.turn;
    const s = rider({ yaw: E });
    s.go(1, { moveY: 0.3, moveX: 1 });
    expect(s.ride.turn).toBeGreaterThan(fast * 1.4);
    // the look
    const m = rider({ x: -80, yaw: E });
    m.go(3, { moveY: 1 });
    m.player.yaw = E - 0.8;
    m.go(3, { moveY: 1 });
    expect(m.ride.heading).toBeCloseTo(E - 0.8, 1);
    expect(m.player.yaw).toBeCloseTo(E - 0.8, 5);
  });

  it('gets away from a wall by the look and the throttle alone, and is not steered by a glance back', () => {
    for (const [yaw, look] of [[E, -E + 0.4], [E - 0.7, -E - 0.4], [E + 0.7, -E + 0.4], [E - 0.2, E + Math.PI], [0.3, Math.PI]]) {
      const r = rider({ x: 30, yaw });
      r.go(8, { moveY: 1 });
      r.player.yaw = look;
      r.go(8, { moveY: 1 });
      const off = Math.atan2(Math.sin(look - r.ride.heading), Math.cos(look - r.ride.heading));
      expect(Math.abs(off), `${yaw} -> ${look}`).toBeLessThan(0.1);
      expect(kmh(r)).toBeGreaterThan(10);
    }
    const g = rider({ x: -150, yaw: E });
    g.go(5, { moveY: 1 });
    g.player.yaw = -E;
    g.go(1.5, { moveY: 1 });
    expect(g.ride.heading).toBeCloseTo(E, 3);
  });

  it('feels a kerb as a bump and rides on', () => {
    expect(KERB_MAX).toBeGreaterThan(0.15);
    const r = rider({ z: -10, yaw: 0 });
    let bumps = 0;
    let dip = 9;
    r.go(6, { moveY: 1 }, () => {
      if (r.ride.bump > 0.3) bumps++;
      dip = Math.min(dip, r.player.eyeOffset - (r.ride.yR - r.player.position.y));
    });
    expect(bumps).toBe(2); // the front wheel, then the rear one
    expect(r.player.position.y).toBeCloseTo(0.15, 5);
    expect(r.player.position.z).toBeLessThan(-21);
    expect(dip).toBeLessThan(EYE_UP - 0.004);
    // and down again
    const d = rider({ z: -24, yaw: Math.PI });
    d.go(5, { moveY: 1 });
    expect(d.player.position.y).toBe(0);
    expect(d.player.grounded).toBe(true);
  });

  it('is stopped by steps, water, a wall and people, with the front wheel before them', () => {
    const nose = (r) => STAND - SCOOTER.frontZ + SCOOTER.wheelR;
    const steps = rider({ z: -30, yaw: 0 });
    steps.go(8, { moveY: 1 });
    expect(steps.ride.v).toBe(0);
    expect(steps.ride.why).toBe('steps');
    expect(steps.player.position.y).toBeCloseTo(0.15, 5);
    // down a flight neither
    const water = rider({ z: 15, yaw: Math.PI });
    water.go(8, { moveY: 1 });
    expect(water.ride.v).toBe(0);
    expect(['water', 'edge']).toContain(water.ride.why);
    expect(water.player.position.z).toBeLessThan(30);
    expect(water.motion.swimming).toBe(false);
    const wall = rider({ x: 25, yaw: E });
    wall.go(8, { moveY: 1 });
    expect(wall.ride.v).toBeLessThan(0.05);
    expect(wall.player.position.x + nose(wall)).toBeLessThan(40.05);
    // it can be turned away and ridden on
    wall.go(2, { moveX: 1 });
    wall.go(2, { moveY: 1 });
    expect(wall.ride.v).toBeGreaterThan(1);
    // somebody stands at x = 20
    const body = rider({ yaw: E, clearance: (x, z, hx, hz, reach) => Math.min(reach, Math.max(0, 20 - 0.28 - x)) });
    body.go(10, { moveY: 1 });
    expect(body.ride.v).toBeLessThan(0.05);
    expect(body.player.position.x).toBeGreaterThan(17);
    expect(body.player.position.x + STAND - SCOOTER.frontZ).toBeLessThan(20 - 0.2);
  });

  it('brakes and stands before the rider gets off', () => {
    const r = rider({ x: -80, yaw: E });
    r.go(8, { moveY: 1 });
    r.ride.halting = true;
    let stopped = false;
    r.go(4, { moveY: 1 }, () => {
      stopped = stopped || r.ride.stopped;
    });
    expect(stopped).toBe(true);
    expect(r.ride.v).toBe(0);
    r.go(1 / 60, { jump: true });
    expect(r.ride.rang).toBe(true);
  });

  it('gives the same ride at 20 and at 120 frames a second', () => {
    const dist = [20, 120].map((fps) => {
      const r = rider({ x: -80, yaw: E });
      const f = { moveX: 0, moveY: 1, jump: false };
      for (let k = 0; k < 6 * fps; k++) r.ride.drive(1 / fps, f, r.motion);
      return r.player.position.x;
    });
    expect(Math.abs(dist[0] - dist[1])).toBeLessThan(0.6);
  });
});

describe('scooter: rules', () => {
  it('knows the season', () => {
    expect([15, 120, 121, 172, 304, 305].map(inSeason)).toEqual([false, false, true, true, true, false]);
  });

  it('slow, closed and open places of Saint Petersburg', () => {
    let street = 'Казанская улица';
    const nav = { streets: { nearest: (x, z, r, hit) => ((hit.dist = 5), 1), nameOf: () => street } };
    const Z = new ScooterRules({ zones: SCOOTER_ZONES, nav });
    Z.reset(0, 0);
    expect(Z.limit).toBe(0);
    expect(Z.name).toBe('Дворцовая площадь');
    expect(Z.at(894, -520).limit).toBe(10); // the Field of Mars
    expect(Z.at(41, -1243).limit).toBe(0); // the fortress
    expect(Z.at(-757, 293).name).toBe('Сенатская площадь');
    expect(Z.at(2000, 500)).toEqual({ limit: 20, name: '' });
    street = 'Невский проспект';
    expect(Z.at(2000, 500).limit).toBe(15);
    // a corner crossed in a moment changes nothing; a street one stays on does, once
    street = 'Казанская улица';
    Z.reset(2000, 500);
    street = 'Невский проспект';
    expect(Z.update(0.25, 2000, 500)).toBe(false);
    street = 'Казанская улица';
    for (let k = 0; k < 9; k++) expect(Z.update(0.25, 2000, 500)).toBe(false);
    street = 'Невский проспект';
    let n = 0;
    for (let k = 0; k < 12; k++) n += Z.update(0.25, 2000, 500) ? 1 : 0;
    expect(n).toBe(1);
    expect(Z.limit).toBe(15);
    // Victory Day: no service in the centre, service across the Neva
    expect(Z.closed(129, 500, 500)).toBe(true);
    expect(Z.closed(129, 0, -2500)).toBe(false);
    expect(Z.closed(172, 500, 500)).toBe(false);
    expect(new ScooterRules().at(0, 0).limit).toBe(20);
  });
});

describe('scooter: the parked ones', () => {
  const crowd = (day) => ({ day, cx: 0, cz: 0, radius: 200, walk: null, nLanes: 0, _heightAt: () => 0.15, _time: 0, ctx: null });
  const show = (sc) => {
    sc.listN = 0;
    sc._scooters();
  };

  it('are taken out of the street, left where one stops, taken again, and gone out of season', () => {
    const c = crowd(172);
    const sc = new Scenes(c);
    const row = { kind: GEAR.SCOOTER, x: 5, y: 0.15, z: 1, yaw: 0, tint: 0x7a3fc2 };
    sc._show(row);
    expect(sc.scooterNear(5, 2.5, 2)).toBe(row);
    expect(sc.scooterNear(5, 4, 2)).toBe(null);
    sc.takeScooter(row);
    expect(sc.scooterNear(5, 1, 2)).toBe(null);
    sc._show({ ...row }); // the layout of the row made anew
    expect(sc.listN).toBe(0);
    const it1 = sc.leaveScooter(20, 0.15, 3, 0.5, row.tint);
    expect(it1.yaw).toBeCloseTo(-0.5, 6);
    show(sc);
    expect(sc.scooterNear(20, 3, 2)).toBe(it1);
    sc.takeScooter(it1);
    show(sc);
    expect(sc.listN).toBe(0);
    for (let k = 0; k < 20; k++) sc.leaveScooter(k * 3, 0, 0, 0, 0xffffff);
    show(sc);
    expect(sc.listN).toBe(12);
    c.day = 320;
    show(sc);
    expect(sc.listN).toBe(0);
    c.day = 130;
    show(sc);
    expect(sc.listN).toBe(0);
  });
});

describe('scooter: the model', () => {
  it('has the size of the parked ones, sound normals and a reasonable weight', () => {
    const m = buildScooterModel();
    let tris = 0;
    for (const k in m) {
      const { position: P, normal: N, index: I } = m[k];
      tris += I.length / 3;
      const a = new Vector3();
      const b = new Vector3();
      const c = new Vector3();
      const n = new Vector3();
      for (let i = 0; i < I.length; i += 3) {
        a.fromArray(P, I[i] * 3);
        b.fromArray(P, I[i + 1] * 3).sub(a);
        c.fromArray(P, I[i + 2] * 3).sub(a);
        n.fromArray(N, I[i] * 3).add(a.fromArray(N, I[i + 1] * 3)).add(a.fromArray(N, I[i + 2] * 3));
        if (!(b.cross(c).dot(n) >= -1e-9)) throw new Error(`${k}: a face turned inside out`);
      }
      for (const v of N) if (!Number.isFinite(v)) throw new Error(`${k}: a bad normal`);
    }
    expect(tris).toBeLessThan(18000);
    const y = m.front.position.filter((_, i) => i % 3 === 1);
    expect(Math.max(...y)).toBeCloseTo(SCOOTER.wheelR, 2);
  });
});
