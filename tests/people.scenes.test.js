/**
 * The figures of the street that stay in a place (src/sim/people/scenes.js, sites.js, roles.js, gear.js):
 * the site table, the roles' clothes and poses, the meshes of the things they bring, and, on the real city
 * (public/data/spb), who is out at which hour, on which day and in which weather (docs/style/life.md 2, 6.5):
 * the right hour shows the figure, a wrong one does not. The real-city part is skipped without the baked data.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildNav } from '../src/sim/nav/build.js';
import { createNav } from '../src/sim/nav.js';
import { Crowd, MODE } from '../src/sim/people/crowd.js';
import { Places, BLOCK } from '../src/sim/people/places.js';
import { SITES, sitesOf } from '../src/sim/people/sites.js';
import { ROLE, roleKind, roleFemale, applyRole } from '../src/sim/people/roles.js';
import { GEAR, VARIANT, DOG, buildGear, buildAllGear } from '../src/sim/people/gear.js';
import { ACT, BIKE, SCOOTER, hipDrop, sitWeight, lowSeat } from '../src/sim/people/rig.js';
import { STRIDE, LAYOUT, KIND, ARM, makeLook, createLookInfo } from '../src/sim/people/look.js';
import { FEAT } from '../src/sim/people/model.js';
import { Rng, seedFrom } from '../src/core/rng.js';
import { gear as gearTask } from '../src/workers/tasks/people.js';
import { drawSpan } from '../src/world/bridges/schedule.js';

const DATA = fileURLToPath(new URL('../public/data/spb/', import.meta.url));
const have = existsSync(DATA + 'nav.vwz') && existsSync(DATA + 'manifest.json');
const gunzipText = (bytes) => (bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes).toString('utf8') : bytes.toString('utf8'));

describe('the site table', () => {
  const S = SITES.spb;
  const unit = (v) => Math.abs(Math.hypot(v[0], v[1]) - 1) < 0.02;

  it('names every place once and gives finite points and unit directions', () => {
    for (const list of [S.music, S.art, S.stalls, S.queues, S.weddings, S.steps]) {
      const ids = list.map((s) => s.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
    for (const s of [...S.music, ...S.art, ...S.stalls, ...S.queues, ...S.steps]) {
      expect(s.at).toHaveLength(2);
      expect(Number.isFinite(s.at[0]) && Number.isFinite(s.at[1])).toBe(true);
      // inside the baked city (about 11 x 9 km round the origin)
      expect(Math.abs(s.at[0])).toBeLessThan(6000);
      expect(Math.abs(s.at[1])).toBeLessThan(5000);
      if (s.dir) expect(unit(s.dir)).toBe(true);
      if (s.face) expect(unit(s.face)).toBe(true);
      if (s.n) expect(s.n[0]).toBeLessThanOrEqual(s.n[1]);
    }
    for (const w of S.weddings) {
      expect(w.spots.length).toBeGreaterThan(0);
      for (const p of w.spots) expect(Math.hypot(p.back[0] - p.at[0], p.back[1] - p.at[1])).toBeGreaterThan(5);
    }
  });

  it('holds the places of life.md 6.5', () => {
    const ids = (l) => l.map((s) => s.id);
    // the musicians' spots: the arch of the General Staff, Palace Square, the metro doors, Singer, the Strelka
    expect(ids(S.music)).toEqual(expect.arrayContaining(['arch', 'palace', 'msad', 'mkon', 'singer', 'anichkov', 'strelka']));
    expect(S.music.find((s) => s.id === 'palace').band).toBeGreaterThanOrEqual(17);
    // the artists by the Catholic church of Nevsky 32-34, the stalls by the Saviour and on Konyushennaya Square
    expect(ids(S.art)).toContain('catherine');
    expect(ids(S.stalls)).toEqual(expect.arrayContaining(['saviour-canal', 'konyushennaya']));
    expect(ids(S.queues)).toEqual(expect.arrayContaining(['hermitage', 'kunstkamera']));
    expect(ids(S.weddings)).toEqual(expect.arrayContaining(['strelka', 'horseman']));
    expect(S.watch['Дворцовый мост']).toBe(1);
    // an unknown city has empty lists, not an error
    const none = sitesOf('nowhere');
    expect(none.music).toEqual([]);
    expect(none.watch).toEqual({});
  });
});

describe('the roles', () => {
  const dress = (role, seed, temp = 18) => {
    const rec = new Float32Array(STRIDE);
    const info = createLookInfo();
    const rng = new Rng(seedFrom('test-role', role, seed));
    const u = rng.next();
    makeLook(rng, roleKind(role, u), { temp, rain: 0, female: roleFemale(role, u) }, rec, 0, info);
    const res = applyRole(rec, 0, role, new Rng(seedFrom('test-role-2', role, seed)), { temp, seat: 1.6, sitting: false });
    return { rec, res, info };
  };

  it('dress every role into a finite record with the pose of its trade', () => {
    for (const [name, role] of Object.entries(ROLE)) {
      if (role === ROLE.NONE) continue;
      for (let seed = 0; seed < 12; seed++) {
        const { rec, res } = dress(role, seed);
        for (let k = 0; k < STRIDE; k++) expect(Number.isFinite(rec[k]), `${name} field ${k}`).toBe(true);
        expect(rec[LAYOUT.ARMS]).toBe(res.arms);
        expect(res.arms & 15).toBeLessThanOrEqual(15);
      }
    }
    expect(Math.floor(dress(ROLE.CYCLIST, 1).res.act)).toBe(ACT.BIKE);
    expect(Math.floor(dress(ROLE.BIKE_COURIER, 1).res.act)).toBe(ACT.BIKE);
    expect(Math.floor(dress(ROLE.SCOOTERIST, 1).res.act)).toBe(ACT.SCOOTER);
    expect(Math.floor(dress(ROLE.DOG_WALKER, 1).res.act)).toBe(ACT.LEAD);
    expect(Math.floor(dress(ROLE.GUITARIST, 1).res.act)).toBe(ACT.GUITAR);
    expect(Math.floor(dress(ROLE.VIOLINIST, 1).res.act)).toBe(ACT.VIOLIN);
    expect(Math.floor(dress(ROLE.SAXOPHONIST, 1).res.act)).toBe(ACT.SAX);
    expect(Math.floor(dress(ROLE.ACCORDIONIST, 1).res.act)).toBe(ACT.ACCORDION);
    expect(Math.floor(dress(ROLE.DRUMMER, 1).res.act)).toBe(ACT.DRUM);
    expect(Math.floor(dress(ROLE.FISHER, 1).res.act)).toBe(ACT.ROD);
    expect(Math.floor(dress(ROLE.BRIDE, 1).res.act)).toBe(ACT.BOUQUET);
    expect(dress(ROLE.ARTIST, 1).res.sit).toBe(true);
    expect(dress(ROLE.STEP_SITTER, 1).res.sit).toBe(true);
    expect(dress(ROLE.PHOTOGRAPHER, 1).res.arms & 15).toBe(ARM.PHOTO);
  });

  it('put nobody on a saddle in a skirt or with a cup in the hand, and raise phones among the watchers', () => {
    let phones = 0;
    for (let seed = 0; seed < 60; seed++) {
      for (const role of [ROLE.CYCLIST, ROLE.SCOOTERIST, ROLE.BIKE_COURIER]) {
        const { rec } = dress(role, seed);
        const flags = rec[LAYOUT.FLAGS];
        // both hands are on the bar
        expect(flags & (FEAT.CUP | FEAT.HANDBAG | FEAT.PHONE)).toBe(0);
        if (role === ROLE.SCOOTERIST) continue; // one stands on a scooter in whatever one wears
        expect(flags & FEAT.SKIRT).toBe(0);
        expect(rec[LAYOUT.COAT]).toBe(0);
      }
      if (Math.floor(dress(ROLE.WATCHER, seed).res.act) === ACT.PHONE_UP) phones++;
    }
    // a good part of the crowd at the bridges films the rise, not all of it
    expect(phones).toBeGreaterThan(10);
    expect(phones).toBeLessThan(50);
  });

  it('give the bride and the groom their sexes, fishermen and drummers mostly men', () => {
    expect(roleFemale(ROLE.BRIDE, 0.9)).toBe(true);
    expect(roleFemale(ROLE.GROOM, 0.1)).toBe(false);
    expect(roleFemale(ROLE.FISHER, 0.5)).toBe(false);
    expect(roleFemale(ROLE.QUEUER, 0.5)).toBeUndefined();
    expect(roleKind(ROLE.BIKE_COURIER)).toBe(KIND.COURIER);
    expect(roleKind(ROLE.QUEUER, 0.2)).toBe(KIND.TOURIST);
    expect(roleKind(ROLE.FISHER, 0.1)).toBe(KIND.ELDERLY);
  });

  it('seat low sitters without sinking them: the hip drop grows with the seat and never exceeds a leg', () => {
    expect(hipDrop(0, 1)).toBe(0);
    const chair = hipDrop(1, 1);
    const low = hipDrop(lowSeat(0.2), 1);
    expect(chair).toBeGreaterThan(0.25);
    expect(low).toBeGreaterThan(chair);
    expect(low).toBeLessThan(0.95);
    expect(sitWeight(0)).toBe(0);
    expect(sitWeight(1)).toBeCloseTo(1, 5);
    // an act code above the sitting range is not a sitting pose
    expect(sitWeight(ACT.GUITAR)).toBeLessThan(0.01);
    expect(sitWeight(ACT.BIKE)).toBe(0);
    expect(sitWeight(ACT.DRUM + 0.97)).toBeGreaterThan(0.9);
  });
});

describe('the things people bring', () => {
  const all = buildAllGear();
  const box = (m, test) => {
    const b = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 };
    const st = m.ctl.length / (m.position.length / 3);
    for (let i = 0; i < m.position.length / 3; i++) {
      if (test && !test(m, i, st)) continue;
      const x = m.position[3 * i];
      const y = m.position[3 * i + 1];
      const z = m.position[3 * i + 2];
      if (x < b.x0) b.x0 = x;
      if (x > b.x1) b.x1 = x;
      if (y < b.y0) b.y0 = y;
      if (y > b.y1) b.y1 = y;
      if (z < b.z0) b.z0 = z;
      if (z > b.z1) b.z1 = z;
    }
    return b;
  };

  it('are built for every kind, with sound buffers, inside the triangle budget', () => {
    expect(Object.keys(all).sort()).toEqual(Object.values(GEAR).sort());
    let total = 0;
    for (const [kind, m] of Object.entries(all)) {
      const n = m.position.length / 3;
      expect(n, kind).toBeGreaterThan(8);
      expect(m.normal.length).toBe(n * 3);
      expect(m.color.length % n).toBe(0);
      expect(m.ctl.length % n).toBe(0);
      expect(m.index.length).toBe(m.triangles * 3);
      let top = 0;
      for (let k = 0; k < m.index.length; k++) if (m.index[k] > top) top = m.index[k];
      expect(top).toBeLessThan(n);
      for (let k = 0; k < m.position.length; k++) {
        if (!Number.isFinite(m.position[k]) || !Number.isFinite(m.normal[k])) throw new Error(`${kind}: not a number at ${k}`);
      }
      for (let i = 0; i < n; i += 7) {
        const l = Math.hypot(m.normal[3 * i], m.normal[3 * i + 1], m.normal[3 * i + 2]);
        expect(l, `${kind} normal ${i}`).toBeGreaterThan(0.98);
        expect(l).toBeLessThan(1.02);
      }
      // one copy of a thing is cheap: there may be a hundred chairs in view
      expect(m.triangles, kind).toBeLessThan(kind === GEAR.MUSIC || kind === GEAR.STALL || kind === GEAR.SMALL ? 2600 : 900);
      total += m.triangles;
    }
    expect(total).toBeLessThan(12000);
    // the same builder runs in the worker task and by kind
    expect(gearTask()[GEAR.BIKE].triangles).toBe(all[GEAR.BIKE].triangles);
    expect(buildGear(GEAR.DOG).triangles).toBe(all[GEAR.DOG].triangles);
    expect(() => buildGear('piano')).toThrow();
  });

  it('have the sizes of the real things', () => {
    const bike = box(all[GEAR.BIKE]);
    // a city bicycle: 1.7-1.9 m long, handlebars about 1.0-1.1 m, wheels on the ground
    expect(bike.z1 - bike.z0).toBeGreaterThan(1.6);
    expect(bike.z1 - bike.z0).toBeLessThan(1.95);
    expect(bike.y1).toBeGreaterThan(0.95);
    expect(bike.y1).toBeLessThan(1.25);
    expect(Math.abs(bike.y0)).toBeLessThan(0.03);
    expect(BIKE.saddleY).toBeGreaterThan(0.8);
    expect(BIKE.saddleY).toBeLessThan(1.05);
    const sc = box(all[GEAR.SCOOTER]);
    // a rental kick scooter: about 1.15 m long, the bar at 1.1-1.25 m
    expect(sc.z1 - sc.z0).toBeGreaterThan(1.0);
    expect(sc.z1 - sc.z0).toBeLessThan(1.35);
    expect(sc.y1).toBeGreaterThan(1.05);
    expect(sc.y1).toBeLessThan(1.3);
    expect(SCOOTER.deckY).toBeGreaterThan(0.08);
    expect(SCOOTER.deckY).toBeLessThan(0.22);
    const dog = box(all[GEAR.DOG]);
    // scale 1 is a large dog: its back at DOG.back, head above it, nose to tail about a metre
    expect(dog.y1).toBeGreaterThan(DOG.back);
    expect(dog.y1).toBeLessThan(DOG.back + 0.35);
    expect(dog.z1 - dog.z0).toBeGreaterThan(0.8);
    expect(dog.z1 - dog.z0).toBeLessThan(1.3);
    expect(dog.x1 - dog.x0).toBeLessThan(0.4);
    const sit = box(all[GEAR.DOG_SIT]);
    expect(sit.z1 - sit.z0).toBeLessThan(dog.z1 - dog.z0);
    const chair = box(all[GEAR.CHAIR]);
    expect(chair.y1).toBeGreaterThan(0.75);
    expect(chair.y1).toBeLessThan(1.0);
    const par = box(all[GEAR.PARASOL]);
    expect(par.y1).toBeGreaterThan(2.2);
    expect(par.y1).toBeLessThan(3.0);
    const easel = box(all[GEAR.EASEL]);
    expect(easel.y1).toBeGreaterThan(1.4);
    expect(easel.y1).toBeLessThan(2.0);
    const stall = box(all[GEAR.STALL]);
    expect(stall.x1 - stall.x0).toBeGreaterThan(1.6);
    expect(stall.y1).toBeLessThan(2.8);
    // the variants are numbered apart inside a kind
    expect(new Set([VARIANT.MUSIC_GUITAR, VARIANT.MUSIC_VIOLIN, VARIANT.MUSIC_SAX, VARIANT.MUSIC_ACCORDION, VARIANT.MUSIC_DRUMS, VARIANT.MUSIC_CASE, VARIANT.MUSIC_CASE_SMALL, VARIANT.MUSIC_AMP, VARIANT.MUSIC_HAT]).size).toBe(9);
  });
});

describe.skipIf(!have)('the scenes on the real city', () => {
  let nav;
  let places;
  const chunks = new Map();
  const read = new Set();
  const NAMES = Object.fromEntries(Object.entries(ROLE).map(([k, v]) => [v, k]));
  const tileData = (i, j) => {
    const k = `${Math.floor(i / 4)}_${Math.floor(j / 4)}`;
    if (!chunks.has(k)) {
      const f = `${DATA}chunks/${k}.vwz`;
      chunks.set(k, existsSync(f) ? JSON.parse(gunzipText(readFileSync(f))) : null);
    }
    const c = chunks.get(k);
    return c ? c.tiles[`${i}_${j}`] : null;
  };
  const need = (x, z, r) => {
    for (let j = Math.floor((-z - r) / 250); j <= Math.floor((-z + r) / 250); j++) {
      for (let i = Math.floor((x - r) / 250); i <= Math.floor((x + r) / 250); i++) {
        const k = `${i}_${j}`;
        if (read.has(k)) continue;
        read.add(k);
        const d = tileData(i, j);
        if (d) places.addTile(k, i, j, d);
      }
    }
  };

  beforeAll(() => {
    nav = createNav(buildNav(JSON.parse(gunzipText(readFileSync(DATA + 'nav.vwz')))));
    places = new Places({ city: { id: 'spb', landmarks: [] } });
  }, 60000);

  /**
   * The crowd at a place (planar e, n) after a second: who of the scenes is there and what stands there.
   * `w`: `{temp, rain, snow}`.
   */
  function scene(e, n, hour, day, w = {}) {
    const S = { 'pedestrians.density': 0.6, 'pedestrians.distance': 220, 'pedestrians.max': 1200 };
    const ctx = {
      city: { id: 'spb', waterLevel: -2.6, curbHeight: 0.15, tileSize: 250 },
      world: { nav, weather: { temperature: w.temp === undefined ? 20 : w.temp, rain: w.rain || 0, snow: w.snow || 0, sunshine: 0.6, factors: { residents: 1, tourists: 1, sitting: 1 } } },
      env: { time: hour, dayOfYear: day },
      settings: { get: (k) => S[k] },
      player: { position: { x: e, y: 0.15, z: -n } },
    };
    need(e, -n, 330);
    const crowd = new Crowd(ctx, places);
    for (let k = 0; k < 30; k++) crowd.update(1 / 30);
    const roles = {};
    for (let i = 0; i < crowd.cap; i++) {
      if (crowd.mode[i] !== MODE.FREE && crowd.role[i]) roles[NAMES[crowd.role[i]]] = (roles[NAMES[crowd.role[i]]] || 0) + 1;
    }
    const things = {};
    const sc = crowd.scenes;
    for (let k = 0; k < sc.listN; k++) things[sc.list[k].kind] = (things[sc.list[k].kind] || 0) + 1;
    return { crowd, roles, things, counts: sc.stats(), n: (name) => roles[name] || 0, t: (kind) => things[kind] || 0 };
  }

  // day 170 is a Friday, 171 a Saturday, 172 a Sunday, 173 a Monday, 174 a Tuesday; day 15 a January Thursday
  it('knows its weekdays', () => {
    expect(scene(30, -44, 12, 171).crowd.demand.weekday).toBe(5);
    expect(scene(30, -44, 12, 173).crowd.demand.weekday).toBe(0);
  });

  it('plays music on Palace Square from noon to the late evening in season, with listeners in an arc', () => {
    const eve = scene(30, -44, 19, 171);
    expect(eve.n('GUITARIST') + eve.n('VIOLINIST') + eve.n('SINGER')).toBeGreaterThanOrEqual(1);
    expect(eve.n('LISTENER')).toBeGreaterThanOrEqual(5);
    expect(eve.t(GEAR.MUSIC)).toBeGreaterThanOrEqual(1); // the open case
    // the listeners stand 2-8 m from the player and look at him
    const c = eve.crowd;
    let m = -1;
    for (let i = 0; i < c.cap; i++) if (c.mode[i] !== MODE.FREE && [ROLE.GUITARIST, ROLE.VIOLINIST, ROLE.SINGER].includes(c.role[i])) m = i;
    expect(m).toBeGreaterThanOrEqual(0);
    let near = 0;
    for (let i = 0; i < c.cap; i++) {
      if (c.mode[i] === MODE.FREE || c.role[i] !== ROLE.LISTENER) continue;
      const dx = c.x[m] - c.x[i];
      const dz = c.z[m] - c.z[i];
      const d = Math.hypot(dx, dz);
      if (d > 14) continue; // another act's listeners
      near++;
      expect(d).toBeGreaterThan(1.8);
      // facing the player: the heading points at him within 50 degrees
      expect((c.hx[i] * dx + c.hz[i] * dz) / d).toBeGreaterThan(0.64);
    }
    expect(near).toBeGreaterThanOrEqual(4);
    // a band with a drummer and a big circle on an evening it comes (a Tuesday of the same week)
    const band = scene(30, -44, 20, 174);
    expect(band.n('DRUMMER')).toBe(1);
    expect(band.n('SINGER')).toBe(1);
    expect(band.n('LISTENER')).toBeGreaterThanOrEqual(30);
    // wrong times: before noon, deep night, January frost, rain
    for (const wrong of [scene(30, -44, 11, 171), scene(30, -44, 4, 171), scene(30, -44, 19, 15, { temp: -8 }), scene(30, -44, 19, 171, { temp: 14, rain: 0.6 })]) {
      expect(wrong.counts.music).toBe(0);
      expect(wrong.n('LISTENER')).toBe(0);
      expect(wrong.t(GEAR.MUSIC)).toBe(0);
    }
  }, 120000);

  it('sets the easels by the Catholic church of Nevsky 32-34 on a summer day only', () => {
    const day = scene(740, -432, 15, 172);
    expect(day.n('ARTIST')).toBeGreaterThanOrEqual(6);
    expect(day.t(GEAR.EASEL)).toBeGreaterThanOrEqual(day.n('ARTIST'));
    for (const wrong of [scene(740, -432, 15, 15, { temp: -8 }), scene(740, -432, 15, 172, { temp: 14, rain: 0.6 }), scene(740, -432, 2, 172)]) {
      expect(wrong.n('ARTIST')).toBe(0);
      expect(wrong.t(GEAR.EASEL)).toBe(0);
    }
  }, 120000);

  it('trades souvenirs by the Saviour and on Konyushennaya Square by day, packs up for the night', () => {
    const day = scene(722, 148, 15, 172);
    expect(day.t(GEAR.STALL)).toBeGreaterThanOrEqual(12);
    expect(day.n('VENDOR')).toBe(day.t(GEAR.STALL));
    // the stalls of Konyushennaya Square are among them (e 540-625, n about 166)
    const sc = day.crowd.scenes;
    let kon = 0;
    for (let k = 0; k < sc.listN; k++) {
      const it = sc.list[k];
      if (it.kind !== GEAR.STALL) continue;
      if (it.x > 535 && it.x < 630 && Math.abs(-it.z - 166) < 12) kon++;
      // a stall stands on free ground: not in a wall, on the roadway, on the water or on a lawn
      expect(places.blockedAt(it.x, it.z)).toBe(BLOCK.FREE);
    }
    expect(kon).toBeGreaterThanOrEqual(2);
    const night = scene(722, 148, 3, 172);
    expect(night.t(GEAR.STALL)).toBe(0);
    expect(night.n('VENDOR')).toBe(0);
    // fewer of them in January, still trading
    const jan = scene(722, 148, 15, 15, { temp: -8 });
    expect(jan.t(GEAR.STALL)).toBeGreaterThan(0);
    expect(jan.t(GEAR.STALL)).toBeLessThan(day.t(GEAR.STALL));
  }, 120000);

  it('queues at the Hermitage gate and at the Kunstkamera in opening hours, not on a Monday or in the evening', () => {
    const tue = scene(-95, 45, 13, 174);
    expect(tue.n('QUEUER')).toBeGreaterThanOrEqual(50);
    // a line, not a heap: nobody of the queue stands closer than 0.45 m to another
    const c = tue.crowd;
    const q = [];
    for (let i = 0; i < c.cap; i++) if (c.mode[i] !== MODE.FREE && c.role[i] === ROLE.QUEUER) q.push(i);
    let close = 0;
    for (let a = 0; a < q.length; a++) for (let b = a + 1; b < q.length; b++) if (Math.hypot(c.x[q[a]] - c.x[q[b]], c.z[q[a]] - c.z[q[b]]) < 0.45) close++;
    expect(close).toBe(0);
    expect(scene(-95, 45, 13, 173).n('QUEUER')).toBe(0);
    expect(scene(-95, 45, 20, 174).n('QUEUER')).toBe(0);
    // shorter in January
    const jan = scene(-95, 45, 13, 13, { temp: -8 });
    expect(jan.n('QUEUER')).toBeGreaterThan(5);
    expect(jan.n('QUEUER')).toBeLessThan(tue.n('QUEUER'));
    expect(scene(-612, 280, 13, 174).n('QUEUER')).toBeGreaterThanOrEqual(15);
    expect(scene(-612, 280, 13, 173).n('QUEUER')).toBe(0);
  }, 120000);

  it('brings the newlyweds to the Strelka and the Bronze Horseman on Fridays and Saturdays in fair weather', () => {
    for (const day of [170, 171]) {
      const w = scene(-500, 500, 14, day);
      expect(w.n('BRIDE')).toBeGreaterThanOrEqual(1);
      expect(w.n('GROOM')).toBe(w.n('BRIDE'));
      expect(w.n('PHOTOGRAPHER')).toBe(w.n('BRIDE'));
      expect(w.n('GUEST')).toBeGreaterThanOrEqual(3 * w.n('BRIDE'));
    }
    expect(scene(-765, -262, 14, 171).n('BRIDE')).toBe(1);
    for (const wrong of [scene(-500, 500, 14, 174), scene(-500, 500, 14, 171, { temp: 14, rain: 0.7 }), scene(-500, 500, 22, 171), scene(-765, -262, 14, 172)]) {
      expect(wrong.n('BRIDE')).toBe(0);
      expect(wrong.n('GUEST')).toBe(0);
    }
  }, 120000);

  it('lines fishermen along the Neva parapet in the smelt run, a few in July, none in January or in rain', () => {
    const may = scene(-300, 244, 6, 130, { temp: 10 });
    const jul = scene(-300, 244, 6, 200);
    expect(may.n('FISHER')).toBeGreaterThanOrEqual(5);
    expect(jul.n('FISHER')).toBeLessThan(may.n('FISHER'));
    // each brings a bucket or a box
    expect(may.t(GEAR.SMALL)).toBeGreaterThanOrEqual(may.n('FISHER'));
    // they stand at the water: free ground with the river within a few metres of where they face
    const c = may.crowd;
    for (let i = 0; i < c.cap; i++) {
      if (c.mode[i] === MODE.FREE || c.role[i] !== ROLE.FISHER) continue;
      let water = false;
      for (let d = 1; d <= 6 && !water; d += 0.5) water = places.blockedAt(c.x[i] + c.hx[i] * d, c.z[i] + c.hz[i] * d) === BLOCK.WATER;
      expect(water).toBe(true);
    }
    expect(scene(-300, 244, 6, 15, { temp: -8 }).n('FISHER')).toBe(0);
    expect(scene(-300, 244, 6, 130, { temp: 10, rain: 0.6 }).n('FISHER')).toBe(0);
  }, 120000);

  it('puts out the cafe terraces from May to October and seats people at them only when it is dry and warm', () => {
    const eve = scene(1223, -490, 19, 172);
    expect(eve.t(GEAR.TABLE)).toBeGreaterThanOrEqual(10);
    expect(eve.t(GEAR.CHAIR)).toBeGreaterThanOrEqual(eve.t(GEAR.TABLE));
    expect(eve.counts.terrace).toBeGreaterThanOrEqual(20);
    // the furniture stays out in the rain and on a cold day, the people do not
    const rain = scene(1223, -490, 19, 172, { temp: 14, rain: 0.6 });
    expect(rain.t(GEAR.TABLE)).toBe(eve.t(GEAR.TABLE));
    expect(rain.counts.terrace).toBe(0);
    expect(scene(1223, -490, 19, 172, { temp: 8 }).counts.terrace).toBeLessThan(eve.counts.terrace / 4);
    // January: neither
    const jan = scene(1223, -490, 19, 15, { temp: -8 });
    expect(jan.t(GEAR.TABLE)).toBe(0);
    expect(jan.t(GEAR.CHAIR)).toBe(0);
    expect(jan.counts.terrace).toBe(0);
  }, 120000);

  it('stands smokers by the bar doors at night, not in the afternoon', () => {
    const night = scene(1299, -556, 23.5, 171);
    expect(night.n('SMOKER')).toBeGreaterThanOrEqual(15);
    expect(scene(1299, -556, 15, 171).n('SMOKER')).toBe(0);
    // outside a door: on free ground, within a few metres of a wall
    const c = night.crowd;
    for (let i = 0; i < c.cap; i++) {
      if (c.mode[i] === MODE.FREE || c.role[i] !== ROLE.SMOKER) continue;
      expect(places.blockedAt(c.x[i], c.z[i])).toBe(BLOCK.FREE);
    }
  }, 120000);

  it('gathers a crowd on the Palace Embankment before the bridge rises, in the navigation season only', () => {
    const before = scene(-330, 246, 0.9, 172);
    expect(before.n('WATCHER')).toBeGreaterThanOrEqual(100);
    const sp = drawSpan('Дворцовый мост');
    const len = Math.hypot(sp.x1 - sp.x0, sp.z1 - sp.z0);
    const onSpan = (x, z) => {
      const t = ((x - sp.x0) * (sp.x1 - sp.x0) + (z - sp.z0) * (sp.z1 - sp.z0)) / len;
      const d = ((z - sp.z0) * (sp.x1 - sp.x0) - (x - sp.x0) * (sp.z1 - sp.z0)) / len;
      return t > -14 && t < len + 14 && Math.abs(d) < sp.hw + 1.5;
    };
    // nobody watches from the roadway or from the lifting part of the bridge
    const c = before.crowd;
    for (let i = 0; i < c.cap; i++) {
      if (c.mode[i] === MODE.FREE || c.role[i] !== ROLE.WATCHER) continue;
      expect(places.blockedAt(c.x[i], c.z[i])).not.toBe(BLOCK.ROADWAY);
      expect(onSpan(c.x[i], c.z[i])).toBe(false);
    }
    // rain sends more than half of them home; the others stay under umbrellas
    const rain = scene(-330, 246, 0.9, 172, { temp: 12, rain: 0.8 }).n('WATCHER');
    expect(rain).toBeLessThan(before.n('WATCHER') * 0.5);
    expect(scene(-330, 246, 0.9, 15, { temp: -8 }).n('WATCHER')).toBe(0);
    expect(scene(-330, 246, 15, 172).n('WATCHER')).toBe(0);
  }, 120000);

  it('parks rental scooters in clusters in the season, none in January', () => {
    const jul = scene(1300, -585, 15, 172);
    expect(jul.t(GEAR.SCOOTER)).toBeGreaterThanOrEqual(8);
    const sc = jul.crowd.scenes;
    // in clusters of two and more: every parked scooter has another within 3 m
    const list = [];
    for (let k = 0; k < sc.listN; k++) if (sc.list[k].kind === GEAR.SCOOTER) list.push(sc.list[k]);
    let alone = 0;
    for (const a of list) {
      expect(places.blockedAt(a.x, a.z)).not.toBe(BLOCK.BUILDING);
      expect(places.blockedAt(a.x, a.z)).not.toBe(BLOCK.WATER);
      if (!list.some((b) => b !== a && Math.hypot(a.x - b.x, a.z - b.z) < 3)) alone++;
    }
    expect(alone).toBeLessThanOrEqual(list.length * 0.25);
    expect(scene(1300, -585, 15, 15, { temp: -8 }).t(GEAR.SCOOTER)).toBe(0);
  }, 120000);

  it('keeps every figure of a scene on ground one can stand on', () => {
    for (const s of [scene(30, -44, 19, 171), scene(722, 148, 15, 172), scene(1223, -490, 19, 172), scene(-500, 500, 14, 171)]) {
      const c = s.crowd;
      let n = 0;
      let bad = 0;
      for (let i = 0; i < c.cap; i++) {
        if (c.mode[i] === MODE.FREE || !c.role[i] || c.role[i] === ROLE.DOG_WALKER) continue;
        n++;
        const b = places.blockedAt(c.x[i], c.z[i]);
        if (b === BLOCK.BUILDING || b === BLOCK.WATER || b === BLOCK.ROADWAY) bad++;
      }
      expect(n).toBeGreaterThan(10);
      expect(bad).toBe(0);
    }
  }, 120000);
});
