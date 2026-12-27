import { describe, it, expect } from 'vitest';
import { SP, SPECIES, LOOK, LOOKS, FAMILIES, presence, pickLook, inSeason, STRIDE } from '../src/sim/birds/species.js';
import { useCity } from '../src/cities/index.js';
import { familyModel, farModel, spriteModel } from '../src/sim/birds/models.js';
import { startCurve, startOrbit, flightPoint, landOrbit, orbitPoint, attitude } from '../src/sim/birds/flight.js';
import { Flocks, Bird, ST, writeBird } from '../src/sim/birds/flocks.js';
import { SkyBirds, SKY } from '../src/sim/birds/sky.js';
import { extractSites, KIND } from '../src/sim/birds/sites.js';

/* ------------------------------------------------------------------------------------ a little world */

// Flat land at 0.15 with one house 20 m tall (x 20..40, z -10..10) and a canal (x < -30).
const HOUSE = { x0: 20, x1: 40, z0: -10, z1: 10, h: 20 };
const inHouse = (x, z) => x > HOUSE.x0 && x < HOUSE.x1 && z > HOUSE.z0 && z < HOUSE.z1;
const WATER_X = -30;
function makeWorld() {
  return {
    ground: (x, z, yRef) => (x < WATER_X ? -5.6 : inHouse(x, z) && yRef >= HOUSE.h ? HOUSE.h : 0.15),
    top: (x, z) => (x < WATER_X ? -5.6 : inHouse(x, z) ? HOUSE.h : 0.15),
    isWater: (x) => x < WATER_X,
    waterY: () => -2.6,
    frozen: () => false,
    rail: (x, z, r, gy, out) => {
      if (Math.abs(x - WATER_X) > r) return false;
      out.x = WATER_X + 0.2;
      out.y = gy + 1;
      out.z = z;
      return true;
    },
  };
}

function makeSink(cap = 2000) {
  const bucket = () => ({ array: new Float32Array(cap * STRIDE), count: 0, cap });
  const full = {};
  for (const f of FAMILIES) full[f] = bucket();
  return { full, far: bucket(), sprite: bucket(), shadow: { array: new Float32Array(cap * 8), count: 0, cap } };
}
const clearSink = (s) => {
  for (const f of FAMILIES) s.full[f].count = 0;
  s.far.count = s.sprite.count = s.shadow.count = 0;
};

const DAY = presence({ day: 172, hour: 13, sunAlt: 50 });

function pigeonSite(x = 0, z = 0, n = 30) {
  return { kind: KIND.PIGEON, x, z, r: 6, n, seed: 1234, pts: [] };
}

function threatAt(x, z, speed = 1.3) {
  return { x, y: 0.15, z, speed, flying: false, still: 0 };
}

function newFlocks(sites, density = 1) {
  const F = new Flocks(makeWorld());
  F.pres = DAY;
  F.density = density;
  F.addTile('0_0', sites);
  return F;
}

const cam = (x, z) => ({ x, y: 1.7, z, fx: 0, fy: 0, fz: -1 });

/* ---------------------------------------------------------------------------------------------- */

describe('birds: species and calendar', () => {
  it('nobody forages in the dark, and the pigeons sit on the ledges', () => {
    const night = presence({ day: 350, hour: 2, sunAlt: -40 });
    expect(night.pigeonGround).toBe(0);
    expect(night.sparrow).toBe(0);
    expect(night.pigeonLedge).toBe(1);
    expect(night.asleep).toBe(1);
    expect(DAY.pigeonGround).toBeGreaterThan(0.9);
  });

  it('rain thins out the birds on the ground', () => {
    const wet = presence({ day: 172, hour: 13, sunAlt: 50, rain: 1 });
    expect(wet.pigeonGround).toBeLessThan(0.2);
    expect(wet.asleep).toBeGreaterThan(0.5);
    // gulls: half of them stay up, the rest sit it out on the water
    expect(wet.gullHerring).toBeLessThan(0.6);
    expect(wet.gullRaft).toBeGreaterThan(0.4);
  });

  it('swifts only from 15 May to 15 August, the hood of the black-headed gull April to July', () => {
    expect(presence({ day: 120, hour: 20, sunAlt: 5 }).swift).toBe(0);
    expect(presence({ day: 180, hour: 20, sunAlt: 5 }).swift).toBeGreaterThan(0.9);
    expect(presence({ day: 180, hour: 20, sunAlt: 5 }).swiftLow).toBeGreaterThan(0.9);
    expect(presence({ day: 100, hour: 12, sunAlt: 30 }).hood).toBe(true);
  });
  it('Moscow: crows lead, few gulls and only from April to October, swifts from 20 May', async () => {
    const summer = { day: 172, hour: 13, sunAlt: 50 };
    const here = presence(summer);
    try {
      await useCity('msk');
      const there = presence(summer);
      expect(there.crowGround).toBeGreaterThan(here.crowGround);
      expect(there.gullHerring).toBeCloseTo(0.1 * here.gullHerring);
      const winter = presence({ day: 20, hour: 13, sunAlt: 12 });
      for (const k of ['gullBh', 'gullCommon', 'gullHerring', 'gullPerch', 'gullRaft']) expect(winter[k], k).toBe(0);
      expect(presence({ day: 137, hour: 20, sunAlt: 5 }).swift).toBe(0);
      expect(presence({ day: 145, hour: 20, sunAlt: 5 }).swift).toBeGreaterThan(0.9);
    } finally {
      await useCity('spb');
    }
    expect(presence({ day: 300, hour: 12, sunAlt: 10 }).hood).toBe(false);
    expect(inSeason(10, 335, 74)).toBe(true);
    expect(inSeason(200, 335, 74)).toBe(false);
  });

  it('pigeon plumages follow the shares of life.md 7.1, a third of herring gulls are young', () => {
    const n = {};
    for (let k = 0; k < 1000; k++) {
      const l = pickLook(SP.PIGEON, (k + 0.5) / 1000);
      n[l] = (n[l] || 0) + 1;
    }
    expect(n[LOOK.PIGEON_BLUE]).toBe(400);
    expect(n[LOOK.PIGEON_CHEQUER]).toBe(300);
    expect(n[LOOK.PIGEON_DARK]).toBe(150);
    let young = 0;
    for (let k = 0; k < 300; k++) if (pickLook(SP.GULL_HERRING, (k + 0.5) / 300) === LOOK.GULL_HERRING_YOUNG) young++;
    expect(young).toBe(100);
    // drakes look like ducks in July and August
    expect(pickLook(SP.MALLARD, 0.1, { eclipse: true })).toBe(LOOK.DRAKE_ECLIPSE);
  });

  it('every look belongs to a species with a size', () => {
    for (const l of LOOKS) {
      expect(SPECIES[l.sp]).toBeTruthy();
      expect(l.length).toBeGreaterThan(0.04);
      expect(l.far).toHaveLength(4);
    }
  });
});

describe('birds: models', () => {
  for (const fam of FAMILIES) {
    it(`${fam}: indices valid, no NaN, within the triangle budget, feet on the ground`, () => {
      const m = familyModel(fam);
      expect(m.triangles).toBeGreaterThan(80);
      expect(m.triangles).toBeLessThan(400);
      for (const i of m.index) expect(i).toBeLessThan(m.vertices);
      for (const arr of [m.position, m.fold, m.normal, m.foldNormal]) for (const v of arr) expect(Number.isFinite(v)).toBe(true);
      // the standing (swimming) pose stands on its origin: nothing much below it, the head well above it
      let minY = Infinity;
      let maxY = -Infinity;
      for (let k = 1; k < m.fold.length; k += 3) {
        minY = Math.min(minY, m.fold[k]);
        maxY = Math.max(maxY, m.fold[k]);
      }
      if (fam !== 'duck') expect(minY).toBeGreaterThan(-0.02);
      expect(maxY).toBeGreaterThan(m.length * 0.15);
      // spread wings span about the species' wingspan
      let span = 0;
      for (let k = 0; k < m.position.length; k += 3) span = Math.max(span, Math.abs(m.position[k]));
      expect(span * 2).toBeGreaterThan(m.length * 1.3);
    });
  }

  it('the far model and the sprite are tiny', () => {
    expect(farModel().triangles).toBeLessThanOrEqual(16);
    expect(spriteModel().triangles).toBe(2);
  });
});

describe('birds: flight paths', () => {
  it('a curve starts and ends where asked, at rest', () => {
    const b = new Bird();
    startCurve(b, 0, 1, 0, 10, 5, -20, 2, 3, 10);
    const p = { x: 0, y: 0, z: 0 };
    expect(flightPoint(b, 0, p)).toBe(false);
    expect(p).toEqual({ x: 0, y: 1, z: 0 });
    expect(flightPoint(b, b.bT, p)).toBe(true);
    expect(p.x).toBeCloseTo(10);
    expect(p.y).toBeCloseTo(5);
    expect(p.z).toBeCloseTo(-20);
    const q = { x: 0, y: 0, z: 0 };
    flightPoint(b, b.bT - 0.01, q);
    expect(Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z)).toBeLessThan(0.05);
  });

  it('an orbit is continuous from the launch to the landing', () => {
    const b = new Bird();
    const c = { cx: 40, cy: 0, cz: 0, R: 40, w: 0.3, th0: Math.PI, H: 20, climb: 6 };
    startOrbit(b, 0, 0.2, 0, 0, 3, 2, c, 0, 0, 0, 3);
    const p = { x: 0, y: 0, z: 0 };
    const q = { x: 0, y: 0.2, z: 0 };
    let maxStep = 0;
    let landed = false;
    for (let t = 0; t < 80; t += 1 / 30) {
      if (t > 30 && b.T2 === Infinity) landOrbit(b, t, 5, 0.25, 5, 12);
      landed = flightPoint(b, t, p);
      maxStep = Math.max(maxStep, Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z));
      q.x = p.x;
      q.y = p.y;
      q.z = p.z;
      if (landed) break;
    }
    expect(landed).toBe(true);
    expect(p.x).toBeCloseTo(5);
    expect(maxStep).toBeLessThan(25 / 30);
    orbitPoint(b, 10, p);
    expect(Math.hypot(p.x - 40, p.z)).toBeCloseTo(40);
  });

  it('banks into a right turn', () => {
    const b = { vx: 10, vy: 0, vz: 0, yaw: 0, pitch: 0, roll: 0 };
    for (let k = 0; k < 30; k++) attitude(b, 1 / 30);
    expect(b.yaw).toBeCloseTo(Math.PI / 2, 1);
    expect(b.roll).toBeGreaterThan(0);
  });
});

describe('birds: flocks', () => {
  it('a pigeon group fills to its count and walks on the ground, pecking', () => {
    const F = newFlocks([pigeonSite()]);
    const th = threatAt(0, 80);
    for (let k = 0; k < 600; k++) F.update(1 / 30, th, cam(0, 80));
    const g = F.active[0];
    expect(g).toBeTruthy();
    expect(g.birds.length).toBe(30);
    let moved = 0;
    for (const b of g.birds) {
      expect(b.state).toBe(ST.GROUND);
      expect(Math.abs(b.y - b.lift - 0.15)).toBeLessThan(0.02);
      if (Math.hypot(b.x - b.hx, b.z - b.hz) > 0.2) moved++;
    }
    expect(moved).toBeGreaterThan(10);
  });

  it('the count follows the density setting and the hour', () => {
    const F = newFlocks([pigeonSite(0, 0, 40)], 0.5);
    for (let k = 0; k < 30; k++) F.update(1 / 30, threatAt(0, 80), cam(0, 80));
    expect(F.active[0].birds.length).toBe(20);
    const G = newFlocks([pigeonSite(0, 0, 40)], 1);
    G.pres = presence({ day: 172, hour: 1, sunAlt: -20 });
    for (let k = 0; k < 30; k++) G.update(1 / 30, threatAt(0, 80), cam(0, 80));
    expect(G.active[0].birds.length).toBe(0);
  });

  it('walks aside at 2-3 m, takes off together at 1-2.5 m, circles clear of the house and lands again', () => {
    const F = newFlocks([pigeonSite()]);
    const far = threatAt(0, 80);
    for (let k = 0; k < 300; k++) F.update(1 / 30, far, cam(0, 80));
    const g = F.active[0];
    // walk straight into the flock
    let flew = 0;
    let minFlushDist = Infinity;
    const th = threatAt(0, 15);
    for (let k = 0; k < 600 && flew === 0; k++) {
      th.z -= 1.3 / 30;
      F.update(1 / 30, th, cam(th.x, th.z));
      for (const b of g.birds) {
        if (b.state === ST.FLY) {
          flew++;
          minFlushDist = Math.min(minFlushDist, Math.hypot(b.x - th.x, b.z - th.z));
        }
      }
    }
    expect(flew).toBeGreaterThan(0);
    expect(minFlushDist).toBeLessThan(3.5);
    // the whole flock follows within two seconds; then nobody is under the ground or inside the house
    th.x = 0;
    th.z = 70;
    let maxUp = 0;
    let bad = 0;
    for (let k = 0; k < 60; k++) F.update(1 / 30, th, cam(0, 70));
    expect(g.birds.filter((b) => b.state === ST.FLY).length).toBeGreaterThan(25);
    for (let k = 0; k < 30 * 70; k++) {
      F.update(1 / 30, th, cam(0, 70));
      for (const b of g.birds) {
        if (b.y < 0.15 + b.lift * 0.5 - 0.05) bad++;
        if (inHouse(b.x, b.z) && b.y < HOUSE.h + 0.3) bad++;
        maxUp = Math.max(maxUp, b.y);
      }
    }
    expect(bad).toBe(0);
    expect(maxUp).toBeGreaterThan(12);
    // everybody is down again, on the square
    expect(g.birds.filter((b) => b.state === ST.GROUND).length).toBe(g.birds.length);
    for (const b of g.birds) expect(Math.hypot(b.x - g.x, b.z - g.z)).toBeLessThan(g.r + 3);
    expect(F.counts.takeoffs).toBeGreaterThanOrEqual(30);
  });

  it('a runner flushes them from further away than a walker', () => {
    const dist = (speed) => {
      const F = newFlocks([pigeonSite()]);
      const th = threatAt(0, 30, speed);
      for (let k = 0; k < 300; k++) F.update(1 / 30, threatAt(0, 80), cam(0, 80));
      for (let k = 0; k < 900; k++) {
        th.z -= speed / 30;
        F.update(1 / 30, th, cam(th.x, th.z));
        const b = F.active[0].birds.find((x) => x.state === ST.FLY);
        if (b) {
          let m = Infinity;
          for (const o of F.active[0].birds) m = Math.min(m, Math.hypot(o.x - th.x, o.z - th.z));
          return m;
        }
      }
      return 0;
    };
    expect(dist(5)).toBeGreaterThan(dist(1.3));
  });

  it('a car driving through the flock sends it up while the player is far away', () => {
    const F = newFlocks([pigeonSite()]);
    const car = { x: -60, z: 1, speed: 9 };
    F.vehicles = (x, z, r, out) => {
      if (Math.hypot(car.x - x, car.z - z) > r) return false;
      out.x = car.x;
      out.z = car.z;
      out.vx = car.speed;
      out.vz = 0;
      out.speed = car.speed;
      return true;
    };
    const far = threatAt(0, 90);
    for (let k = 0; k < 300; k++) F.update(1 / 30, far, cam(0, 90));
    expect(F.counts.flying).toBe(0);
    let flown = 0;
    for (let k = 0; k < 450; k++) {
      car.x += car.speed / 30;
      F.update(1 / 30, far, cam(0, 90));
      flown = Math.max(flown, F.counts.flying);
    }
    expect(flown).toBeGreaterThan(20);
    // without a car nothing happens
    const G = newFlocks([pigeonSite()]);
    G.vehicles = () => false;
    let none = 0;
    for (let k = 0; k < 750; k++) {
      G.update(1 / 30, far, cam(0, 90));
      none = Math.max(none, G.counts.flying);
    }
    expect(none).toBe(0);
  });

  it('nothing pops: groups come and go beyond the draw distance, and the pool keeps memory flat', () => {
    const sites = [];
    for (let k = 0; k < 20; k++) sites.push({ ...pigeonSite(k * 120, 0, 20), seed: k });
    const F = newFlocks(sites);
    const sink = makeSink();
    const th = threatAt(0, 0);
    let made = 0;
    for (let lap = 0; lap < 2; lap++) {
      for (let k = 0; k < 30 * 120; k++) {
        th.x = lap === 0 ? k * (2400 / (30 * 120)) : 2400 - k * (2400 / (30 * 120));
        F.update(1 / 30, th, cam(th.x, th.z));
        clearSink(sink);
        F.write(sink, { ...cam(th.x, th.z), tan: 10 });
        expect(F.counts.birds).toBeLessThan(150);
      }
      if (lap === 0) made = F.counts.spawned;
    }
    // birds were recycled: the second lap reused the pool
    expect(F.pool.length + F.counts.birds).toBeLessThanOrEqual(made);
  });

  it('gulls soar over the water and stand on the parapet; ducks stay on the water', () => {
    const pts = [];
    for (let k = 0; k < 10; k++) pts.push(-60 - (k % 3) * 8, -40 + k * 8);
    const sites = [
      { kind: KIND.GULL_AIR, x: -60, z: 0, r: 125, n: 8, seed: 5, pts, wide: 0.5, big: 0 },
      { kind: KIND.GULL_PERCH, x: -29, z: 0, r: 2, n: 1, seed: 6, pts: [-29.8, 0, 1, -Math.PI / 2, -46, 0] },
      { kind: KIND.DUCK, x: -40, z: 0, r: 16, n: 10, seed: 7, pts: pts.map((v, i) => (i % 2 ? v : -36 - (i % 3))) },
    ];
    const F = newFlocks(sites);
    const th = threatAt(-10, 0);
    let wet = 0;
    let n = 0;
    for (let k = 0; k < 30 * 60; k++) {
      F.update(1 / 30, th, cam(-10, 0));
      for (const g of F.active) {
        for (const b of g.birds) {
          if (g.kind === KIND.DUCK) {
            n++;
            if (b.x < WATER_X && Math.abs(b.y - b.lift + 2.6) < 0.05) wet++;
          }
          if (g.kind === KIND.GULL_AIR && b.state === ST.FLY && b.fade > 0.5) expect(b.y).toBeGreaterThan(-2.6);
        }
      }
    }
    expect(n).toBeGreaterThan(0);
    expect(wet / n).toBeGreaterThan(0.98);
    const perch = F.active.find((g) => g.kind === KIND.GULL_PERCH);
    expect(perch.birds.length).toBe(1);
    const gull = perch.birds[0];
    expect(gull.state).toBe(ST.PERCH);
    expect(gull.y - gull.lift).toBeCloseTo(1.15, 1);
    // walk up to it: it drops off and glides out over the water
    th.x = -28.2;
    for (let k = 0; k < 60; k++) F.update(1 / 30, th, cam(-28.2, 0));
    expect(gull.state).toBe(ST.FLY);
  });

  it('ducks paddle over to someone standing still at the railing and wait a few metres off', () => {
    const pts = [];
    for (let z = -40; z <= 40; z += 4) pts.push(-38, z, -44, z);
    const F = newFlocks([{ kind: KIND.DUCK, x: -41, z: 0, r: 16, n: 8, seed: 11, pts }]);
    const th = threatAt(-29.5, 18, 0);
    for (let k = 0; k < 10 * 30; k++) F.update(1 / 30, th, cam(-29.5, 18));
    const g = F.active.find((q) => q.kind === KIND.DUCK);
    const ds = () => g.birds.filter((b) => b.state === ST.SWIM && b.lead < 0).map((b) => Math.hypot(b.x - th.x, b.z - th.z));
    // the player has walked up and now stands still: within half a minute those of the nearer 20 m are there
    const before = ds();
    th.still = 0;
    for (let k = 0; k < 30 * 30; k++) {
      th.still += 1 / 30;
      F.update(1 / 30, th, cam(-29.5, 18));
    }
    const after = ds();
    const nearBefore = before.map((d, i) => i).filter((i) => before[i] < 20);
    expect(nearBefore.length).toBeGreaterThan(2);
    for (const i of nearBefore) {
      expect(after[i]).toBeLessThan(4.5);
      expect(after[i]).toBeGreaterThan(1.2);
    }
    for (const b of g.birds) expect(b.x).toBeLessThan(WATER_X);
  });

  it('ducks paddle to the wall when a boat comes', () => {
    const pts = [];
    for (let z = -40; z <= 40; z += 4) pts.push(-34, z, -38, z);
    const F = newFlocks([{ kind: KIND.DUCK, x: -36, z: 0, r: 16, n: 8, seed: 12, pts }]);
    const th = threatAt(60, 60, 0);
    for (let k = 0; k < 10 * 30; k++) F.update(1 / 30, th, cam(-10, 0));
    const g = F.active.find((q) => q.kind === KIND.DUCK);
    const boat = { x: -40, z: 60, hx: 0, hz: -1, speed: 3 };
    F.boats = (x, z, r, out) => {
      out[0] = boat;
      return Math.hypot(boat.x - x, boat.z - z) < r ? 1 : 0;
    };
    const wallSide = g.birds.filter((b) => b.state === ST.SWIM && b.lead < 0 && b.x > -39 && Math.abs(b.z - 10) < 30);
    expect(wallSide.length).toBeGreaterThan(1);
    for (let k = 0; k < 20 * 30; k++) {
      boat.z -= 3 / 30;
      F.update(1 / 30, th, cam(-10, 0));
    }
    for (const b of wallSide) {
      expect(b.x).toBeLessThan(WATER_X);
      expect(b.x).toBeGreaterThan(-32);
    }
  });

  it('one mandarin drake, in the duck group of the Лебяжья канавка nearest its point', () => {
    const pts = (z0) => {
      const p = [];
      for (let z = z0 - 12; z <= z0 + 12; z += 4) p.push(-36, z, -40, z);
      return p;
    };
    const name = 'Лебяжья канавка';
    const F = new Flocks(makeWorld());
    F.pres = DAY;
    F.density = 1;
    F.mandarinAt = { x: -38, z: 50, water: /Лебяжья/ };
    F.addTile('0_0', [
      { kind: KIND.DUCK, x: -38, z: 0, r: 16, n: 8, seed: 21, pts: pts(0), name },
      { kind: KIND.DUCK, x: -38, z: 45, r: 16, n: 8, seed: 22, pts: pts(45), name },
      { kind: KIND.DUCK, x: -38, z: 60, r: 16, n: 8, seed: 23, pts: pts(60), name: 'Мойка' },
    ]);
    for (let k = 0; k < 5 * 30; k++) F.update(1 / 30, threatAt(-10, 30, 0), cam(-10, 30));
    const ducks = F.active.filter((g) => g.kind === KIND.DUCK).sort((a, b) => a.site.z - b.site.z);
    expect(ducks.length).toBe(3);
    const mandarins = ducks.map((g) => g.birds.filter((b) => b.look === LOOK.MANDARIN).length);
    expect(mandarins).toEqual([0, 1, 0]);
  });

  it('the noon gun lifts the pigeons within range', () => {
    const F = newFlocks([pigeonSite(0, 0, 20)]);
    F.gun = { x: 340, z: 0, range: 1500 };
    F.hour = 11.99;
    for (let k = 0; k < 60; k++) F.update(1 / 30, threatAt(0, 80), cam(0, 80));
    F.hour = 11.9999;
    F.update(1 / 30, threatAt(0, 80), cam(0, 80));
    F.hour = 12 + 1.2 / 3600; // the sound took one second to come
    F.update(1 / 30, threatAt(0, 80), cam(0, 80));
    for (let k = 0; k < 60; k++) F.update(1 / 30, threatAt(0, 80), cam(0, 80));
    expect(F.active[0].birds.filter((b) => b.state === ST.FLY).length).toBe(20);
  });
});

describe('birds: drawing', () => {
  it('chooses the level of detail by distance and skips what is behind the camera', () => {
    const b = new Bird();
    b.look = LOOK.PIGEON_BLUE;
    b.sp = SP.PIGEON;
    b.fam = 'pigeon';
    b.fade = 1;
    b.state = ST.GROUND;
    const D = { distance: 150, sky: 600, full: 60, sprite: 200 };
    const sink = makeSink();
    const view = { x: 0, y: 1.7, z: 0, fx: 0, fy: 0, fz: -1, tan: 0.8 };
    b.z = -10;
    expect(writeBird(sink, b, view, D)).toBe(1);
    expect(sink.shadow.count).toBe(1);
    b.z = -100;
    expect(writeBird(sink, b, view, D)).toBe(2);
    b.z = -170;
    expect(writeBird(sink, b, view, D)).toBe(0);
    b.z = 10;
    expect(writeBird(sink, b, view, D)).toBe(0);
    b.state = ST.FLY;
    b.z = -400;
    expect(writeBird(sink, b, view, D)).toBe(3);
  });

  it('far flocks fill the sky at a distance and never next to the player', () => {
    const S = new SkyBirds(makeWorld());
    S.pres = DAY;
    S.density = 1;
    for (let k = 0; k < 30 * 20; k++) S.update(1 / 30, { x: 0, y: 1.7, z: 0 }, 600);
    expect(S.counts.flocks).toBeGreaterThan(0);
    for (const f of S.flocks.values()) expect(Math.hypot(f.cx, f.cz)).toBeGreaterThan(150);
  });

  it('winter dusk: the crows wheel over their roost garden, then drop into its trees before going out of sight', () => {
    const W = makeWorld();
    W.isWater = () => false;
    const S = new SkyBirds(W);
    S.roosts = [{ x: 400, z: -300, r: 60 }];
    S.density = 1;
    S.day = 340;
    S.pres = presence({ day: 340, hour: 16.2, sunAlt: -2 });
    expect(S.pres.crowRoost).toBeGreaterThan(0.5);
    for (let k = 0; k < 30 * 30; k++) S.update(1 / 30, { x: 0, y: 1.7, z: 0 }, 900);
    const crows = [...S.flocks.values()].filter((f) => f.kind === SKY.CROWS);
    expect(crows.length).toBe(1);
    const f = crows[0];
    expect(f.birds.length).toBeGreaterThan(20);
    for (const b of f.birds) expect(Math.hypot(b.x - 400, b.z + 300)).toBeLessThan(60 * 1.15 + 25 + 20 + 1);
    // night falls: nobody fades while still high over the roofs
    S.pres = presence({ day: 340, hour: 17, sunAlt: -9 });
    let highFading = 0;
    for (let k = 0; k < 30 * 90; k++) {
      S.update(1 / 30, { x: 0, y: 1.7, z: 0 }, 900);
      for (const b of f.birds) if (b.fadeTo === 0 && b.fade < 0.95 && b.y > 32) highFading++;
    }
    expect(highFading).toBe(0);
    expect(S.flocks.has(f.key)).toBe(false);
  });

  it('far flocks keep above a cathedral under their circle', () => {
    // a cathedral 100 m high, 100 m across, 300 m east of the player
    const W = makeWorld();
    const dome = (x, z) => Math.hypot(x - 300, z) < 50;
    W.top = (x, z) => (dome(x, z) ? 100 : 0.15);
    W.ground = (x, z, yRef) => (dome(x, z) && yRef >= 100 ? 100 : 0.15);
    W.isWater = () => false;
    const S = new SkyBirds(W);
    S.pres = presence({ day: 200, hour: 21, sunAlt: 3 });
    S.density = 1.5;
    let low = 0;
    let seen = 0;
    for (let k = 0; k < 30 * 120; k++) {
      S.update(1 / 30, { x: 0, y: 1.7, z: 0 }, 900);
      if (k < 30 * 20) continue;
      for (const f of S.flocks.values()) {
        for (const b of f.birds) {
          if (!dome(b.x, b.z)) continue;
          seen++;
          if (b.y < 100) low++;
        }
      }
    }
    expect(seen).toBeGreaterThan(50);
    expect(low / seen).toBeLessThan(0.02);
  });
});

describe('birds: sites from tile data', () => {
  // a 250 m tile: a square with a statue, a lawn with trees, a canal along the west edge with a parapet
  const sq = (x0, y0, x1, y1) => [[x0 * 100, y0 * 100, x1 * 100, y0 * 100, x1 * 100, y1 * 100, x0 * 100, y1 * 100]];
  const tile = {
    i: 0,
    j: 0,
    buildings: [{ id: 1, h: 20, rh: 3, p: sq(150, 150, 200, 200), wf: [[2, 2, 2, 2]] }],
    water: [{ k: 'canal', n: 'река Мойка', p: sq(0, 0, 30, 250) }],
    areas: [
      { k: 'pedestrian', p: sq(60, 40, 140, 120) },
      { k: 'grass', p: sq(60, 150, 130, 240) },
    ],
    barriers: [{ k: 'wall', h: 1, wt: 1, pl: [3050, 500, 3050, 24500] }],
    props: [
      { k: 'memorial', t: 'statue', x: 10000, y: 8000 },
      { k: 'bench', x: 7000, y: 5000 },
      ...Array.from({ length: 12 }, (_, k) => ({ k: 'tree', x: 7000 + (k % 4) * 1500, y: 16000 + Math.floor(k / 4) * 2500, h: 14, cr: 3.5 })),
    ],
  };
  const res = extractSites(tile, { tileSize: 250 });
  const of = (k) => res.sites.filter((s) => s.kind === k);

  it('pigeons on the square, by the statue', () => {
    const p = of(KIND.PIGEON);
    expect(p.length).toBeGreaterThan(0);
    for (const s of p) {
      expect(s.x).toBeGreaterThan(55);
      expect(s.x).toBeLessThan(145);
    }
  });

  it('gulls and ducks on the canal, a gull on its parapet, cornice rows on the house', () => {
    expect(of(KIND.GULL_AIR).length).toBe(1);
    expect(of(KIND.DUCK).length).toBeGreaterThan(0);
    for (const s of of(KIND.DUCK)) for (let k = 0; k < s.pts.length; k += 2) expect(s.pts[k]).toBeLessThan(30);
    expect(of(KIND.GULL_PERCH).length).toBeGreaterThan(0);
    const ledges = of(KIND.LEDGE);
    expect(ledges.length).toBeGreaterThan(0);
    for (const s of ledges) for (let k = 2; k < s.pts.length; k += 4) expect(s.pts[k]).toBe(17);
  });

  it('crows on the lawn with the tall trees as refuge', () => {
    const c = of(KIND.CROW);
    expect(c.length).toBeGreaterThan(0);
    expect(c[0].pts.length).toBeGreaterThanOrEqual(4);
  });

  it('is deterministic', () => {
    expect(JSON.stringify(extractSites(tile, { tileSize: 250 }).sites)).toBe(JSON.stringify(res.sites));
  });
});
