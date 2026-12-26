/**
 * What the second review of the street's figures asked for: the cars and the doves of the newlyweds, goods that
 * differ from stall to stall, the visitors' phones at the height of the face, the specks seen from the air, nobody on
 * the drives of the yards or on a pavement mapped twice, the hussar and the courtier beside the costumed pairs, the
 * queue in the Great Courtyard and bicycles walked over Nevsky (docs/style/life.md 3.3, 6.5). The real-city part is
 * skipped without the baked data (public/data/spb).
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildNav } from '../src/sim/nav/build.js';
import { DRIVE_MOVES, createNav } from '../src/sim/nav.js';
import { DE, EDGE } from '../src/sim/nav/const.js';
import { Crowd, MODE } from '../src/sim/people/crowd.js';
import { Places, BLOCK } from '../src/sim/people/places.js';
import { SITES } from '../src/sim/people/sites.js';
import { Riders, RIDER } from '../src/sim/people/riders.js';
import { weddingSeason } from '../src/sim/people/demand.js';
import { DOVE_EVERY, DOVE_FLY, DOVE_GO, DOVE_TAKE, doveAt, doveFlight, doveHands } from '../src/sim/people/doves.js';
import { GOODS, GOODS_COLOURS, GOODS_GLSL, good, goodOf } from '../src/sim/people/goods.js';
import { GEAR, buildAllGear } from '../src/sim/people/gear.js';
import { ACT, DOVE_HOLD, DOVE_UP, sitWeight } from '../src/sim/people/rig.js';
import { ROLE, applyRole } from '../src/sim/people/roles.js';
import { ARM, KIND, LAYOUT, STRIDE, createLookInfo, makeLook, unpack } from '../src/sim/people/look.js';
import { FEAT, REGION, buildFigure, visibleTriangles } from '../src/sim/people/model.js';
import { FarDots, farColor } from '../src/sim/people/fardots.js';
import { ParkedRows } from '../src/sim/traffic.js';
import { TrafficSim } from '../src/sim/traffic/sim.js';
import { P, REC, weddingRow } from '../src/sim/traffic/parked.js';
import { VehicleBatch, linearColours } from '../src/sim/vehicles/batch.js';
import { BODY, BODY_INDEX } from '../src/sim/vehicles/catalog.js';
import { Rng, seedFrom } from '../src/core/rng.js';

const DATA = fileURLToPath(new URL('../public/data/spb/', import.meta.url));
const have = existsSync(DATA + 'nav.vwz') && existsSync(DATA + 'manifest.json');
const gunzipText = (bytes) => (bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes).toString('utf8') : bytes.toString('utf8'));

describe('the standing cars of a street', () => {
  it('reach the screen when a moving one is drawn in the frame that lays them out', () => {
    // (the wedding row of a street without other parked cars is laid out once: whatever is not sent then never shows)
    const u = { value: 0 };
    const ctx = { env: { uniforms: { uTime: u, uNight: u, uWetness: u } } };
    const flat = { name: 'x', vertices: 3, width: 3, rows: 1, types: BODY.length, pos: new Float32Array(12 * BODY.length), nrm: new Float32Array(12 * BODY.length), tris: BODY.map(() => 1) };
    const batch = new VehicleBatch(ctx, [flat], { capacity: [20], atlas: null });
    const a = batch.meshes[0].instanceMatrix;
    const gpu = new Float32Array(a.array.length).fill(NaN);
    // what three.js does with the ranges at a render: sends them (everything when there are none), then empties them
    const render = () => {
      if (!a.updateRanges.length) gpu.set(a.array);
      for (const r of a.updateRanges) gpu.set(a.array.subarray(r.start, r.start + r.count), r.start);
      a.clearUpdateRanges();
    };
    const look = { type: 0, colour: 0xffffff, accent: 0, livery: 0, metallic: false, dirt: 0 };
    const lin = linearColours(look);
    const put = (x) => batch.add(0, x, 0, 0, 0, 0, 0, look, 0.5, 0, 0, 0, lin);
    const xs = () => Array.from({ length: batch.meshes[0].count }, (_, i) => gpu[i * 16 + 12]);
    const frame = (fixed, moving, draw = true) => {
      if (fixed) {
        batch.beginStatic();
        fixed.forEach(put);
        batch.endStatic();
      }
      batch.beginDynamic();
      moving.forEach(put);
      batch.endDynamic();
      if (draw) render();
    };
    frame([1, 2], [10]);
    expect(xs()).toEqual([1, 2, 10]);
    frame(null, [11, 12]);
    expect(xs()).toEqual([1, 2, 11, 12]);
    frame([3, 4, 5], [13]);
    expect(xs()).toEqual([3, 4, 5, 13]);
    // laid out in a frame that is not drawn
    frame([6], [14], false);
    frame(null, [15], false);
    frame(null, [16, 17]);
    expect(xs()).toEqual([6, 16, 17]);
    // later frames send the moving ones alone
    batch.beginDynamic();
    put(18);
    batch.endDynamic();
    expect(a.updateRanges.map((r) => [r.start, r.count])).toEqual([[16, 16]]);
    batch.dispose();
  });
});

describe('the doves of the newlyweds', () => {
  it('are held before the breast, thrown up and let go; the hands come down again', () => {
    expect(doveHands(-1)).toBe(-1);
    expect(doveHands(DOVE_TAKE + 1)).toBe(DOVE_HOLD);
    expect(doveHands(DOVE_GO - 1)).toBe(DOVE_HOLD);
    expect(doveHands(DOVE_GO + 0.5)).toBe(DOVE_UP);
    expect(doveHands(DOVE_GO + 10)).toBe(-1);
    expect(DOVE_GO + DOVE_FLY).toBeLessThan(DOVE_EVERY);
    for (let t = 0; t < DOVE_GO + 6; t += 0.05) {
      const s = doveHands(t);
      expect(Number.isInteger(s)).toBe(true);
      // (whole numbers: the fraction of an act is how far the figure sits)
      if (s >= 0) expect(sitWeight(ACT.DOVE + s)).toBeLessThan(0.02);
    }
    const o = {};
    expect(doveAt(DOVE_HOLD, o).up).toBeGreaterThan(1);
    expect(o.up).toBeLessThan(1.3);
    expect(doveAt(DOVE_UP, o).up).toBeGreaterThan(1.75);
  });

  it('climb over the party and away, one to each side, and are gone at the end', () => {
    const o = {};
    let y = -1;
    for (let s = 0; s <= DOVE_FLY; s += 0.25) {
      doveFlight(s, 1, 0.4, o);
      for (const k of ['x', 'y', 'z', 'yaw', 'pitch', 'roll', 'scale']) expect(Number.isFinite(o[k])).toBe(true);
      expect(o.y).toBeGreaterThan(y);
      y = o.y;
    }
    expect(o.scale).toBe(0);
    expect(y).toBeGreaterThan(15);
    expect(Math.hypot(o.x, o.z)).toBeGreaterThan(40);
    const l = doveFlight(4, 1, 0, {});
    const r = doveFlight(4, -1, 0, {});
    expect(l.x * r.x).toBeLessThan(0);
  });
});

describe('goods that differ from stall to stall', () => {
  const at = (thing, list, seed, o) => goodOf(thing, good(thing, list, o).good[1], seed);

  it('draw their colours by the seed of the copy; one thing keeps the row it has drawn', () => {
    for (const [name, list] of Object.entries(GOODS)) {
      if (list.n < 2) continue;
      const seen = new Set();
      for (let k = 0; k < 60; k++) seen.add(at(12, list, k / 61).join());
      expect(seen.size, name).toBeGreaterThanOrEqual(Math.min(4, list.n - 1));
    }
    // hair, coat and face of a portrait come from one person
    for (let k = 0; k < 40; k++) {
      const s = k / 41;
      const one = [0, 1, 2, 3, 4, 5, 6].map((r) => at(40, GOODS.PORTRAIT, s, { role: r }).join());
      const rows = Array.from({ length: GOODS.PORTRAIT.n }, (_, q) => [0, 1, 2, 3, 4, 5, 6].map((r) => GOODS_COLOURS[GOODS.PORTRAIT.base + q * 7 + r].join()).join('|'));
      expect(rows).toContain(one.join('|'));
      // of two options exactly one shows
      const a = at(41, GOODS.ONE, s, { opt: 0, of: 2 });
      const b = at(41, GOODS.ONE, s, { opt: 1, of: 2 });
      expect((a === null) !== (b === null)).toBe(true);
    }
  });

  it('never shine, and the shader knows every colour of the lists', () => {
    expect(good(1, GOODS.FUR, { k: 1.4 })[0]).toBe(1);
    for (const c of GOODS_COLOURS) for (const v of c) expect(v >= 0 && v <= 1).toBe(true);
    expect(GOODS_GLSL).toContain(`vec3 GOODS[${GOODS_COLOURS.length}]`);
    expect(GOODS_COLOURS.length).toBeLessThan(256); // (8 bits of the code)
  });

  it('make two stalls, two boards of portraits side by side unlike each other, in the same few triangles', () => {
    const all = buildAllGear();
    let total = 0;
    for (const m of Object.values(all)) total += m.triangles;
    // (with the furs of Father Frost, 961)
    expect(total).toBeLessThan(13200);
    for (const kind of [GEAR.STALL, GEAR.EASEL]) {
      const m = all[kind];
      const st = m.ctl.length / (m.position.length / 3);
      let goods = 0;
      let other = 0;
      for (let i = 0; i < m.position.length / 3; i++) {
        if (Math.floor(m.ctl[i * st] + 0.01) % 4 !== 3) continue;
        goods++;
        const a = goodOf(m.ctl[i * st + 2], Math.round(m.ctl[i * st + 3]), 0.21);
        const b = goodOf(m.ctl[i * st + 2], Math.round(m.ctl[i * st + 3]), 0.68);
        if (a !== b) other++;
      }
      expect(goods, kind).toBeGreaterThan(200);
      expect(other / goods, kind).toBeGreaterThan(0.5);
    }
  });
});

describe('the hands and the clothes', () => {
  const rec = new Float32Array(STRIDE);
  const look = (kind, seed, temp = 18) => {
    makeLook(new Rng(seedFrom('fix', kind, seed)), kind, { temp, rain: 0, snow: 0, sun: 0.5, school: true }, rec, 0, createLookInfo());
    return rec;
  };

  it('hold the phone before the face at the railing of a canal, over the crowd only at a drawbridge', () => {
    let both = 0;
    let up = 0;
    for (let k = 0; k < 300; k++) {
      const rng = new Rng(seedFrom('watch', k));
      look(KIND.TOURIST, k);
      const a = applyRole(rec, 0, ROLE.WATCHER, rng, { temp: 18 });
      expect(a.act).not.toBe(ACT.PHONE_UP);
      if (a.arms === ARM.PHOTO + 16 * ARM.PHOTO) both++;
      look(KIND.TOURIST, k);
      if (applyRole(rec, 0, ROLE.WATCHER, new Rng(seedFrom('watch', k)), { temp: 18, variant: 1 }).act === ACT.PHONE_UP) up++;
    }
    expect(both).toBeGreaterThan(60);
    expect(up).toBeGreaterThan(60);
  });

  it('are those of a young couple under the wedding clothes: no grey hair, no stoop', () => {
    let changed = 0;
    for (let k = 0; k < 400; k++) {
      for (const role of [ROLE.BRIDE, ROLE.GROOM]) {
        look(KIND.RESIDENT, `${role}/${k}`);
        const old = rec[LAYOUT.COL + REGION.HAIR];
        applyRole(rec, 0, role, new Rng(seedFrom('wed', role, k)), { temp: 18 });
        const [r, , b] = unpack(rec[LAYOUT.COL + REGION.HAIR]);
        expect(r > 0.5 && r - b < 0.09).toBe(false);
        expect(rec[LAYOUT.OLD]).toBe(0);
        if (rec[LAYOUT.COL + REGION.HAIR] !== old) changed++;
      }
    }
    expect(changed).toBeGreaterThan(20);
  });

  it('dress a hussar in scarlet with a shako and a courtier in a wig and no hat', () => {
    const F = LAYOUT.FLAGS;
    for (let k = 0; k < 20; k++) {
      look(KIND.HUSSAR, k, -10);
      expect(rec[F] & FEAT.PEAKED).toBe(FEAT.TRICORN);
      expect(rec[F] & FEAT.BEANIE).toBe(FEAT.BEANIE);
      expect(rec[LAYOUT.FEM]).toBe(0);
      const [r, g, b] = unpack(rec[LAYOUT.COL + REGION.TOP]);
      expect(r).toBeGreaterThan(3 * Math.max(g, b));
      look(KIND.COURTIER, k, -10);
      expect(rec[F] & FEAT.COURT).toBe(FEAT.COURT);
      expect(rec[F] & (FEAT.BEANIE | FEAT.CAP | FEAT.HOOD)).toBe(0);
      expect(rec[LAYOUT.FEM]).toBe(0);
    }
    for (const l of [0, 1]) {
      const f = buildFigure(l);
      const plain = visibleTriangles(f, 0);
      const shako = visibleTriangles(f, FEAT.SHAKO) - plain;
      expect(shako).toBeGreaterThan(25);
      expect(shako).toBeLessThan(120);
      // neither the knitted hat nor the tricorn under it, no tricorn on the wig
      expect(visibleTriangles(f, FEAT.BEANIE) - plain).not.toBe(shako);
      expect(visibleTriangles(f, FEAT.COURT)).toBe(visibleTriangles(f, FEAT.WIG));
    }
  });
});

describe('the specks from the air', () => {
  it('fill in between the figures from above, not at eye height; dark on snow, lighter on wet stone', () => {
    expect(FarDots.air(1.7)).toBe(0);
    expect(FarDots.air(20)).toBe(0);
    expect(FarDots.air(80)).toBe(1);
    // lit as the figures are: by the sun and the sky of the hour, by the lamps at night
    const grey = (v) => ({ r: v, g: v, b: v });
    const noon = { ambientSky: grey(0.7), ambientGround: grey(0.4), sunColor: grey(1), ambientIntensity: 1.5, sunIntensity: 3 };
    const day = FarDots.light(noon);
    expect(day).toBeGreaterThan(0.4);
    expect(day).toBeLessThan(0.9);
    expect(FarDots.light({ ...noon, sunIntensity: 0 })).toBeLessThan(0.6 * day);
    expect(FarDots.light({ ...noon, snowCover: 1 })).toBeLessThan(0.9 * day);
    expect(FarDots.light({ ...noon, wetness: 1 })).toBeGreaterThan(1.3 * day);
    const night = { ...noon, ambientIntensity: 0.05, sunIntensity: 0.05 };
    expect(FarDots.light(night)).toBeLessThan(0.1 * day);
    expect(FarDots.light({ ...night, lampsOn: true })).toBeGreaterThan(0.08);
    expect(Number.isFinite(FarDots.light({}))).toBe(true);
    const c = [0, 0, 0];
    let jan = 0;
    let light = 0;
    for (let k = 0; k < 400; k++) {
      farColor((k + 0.5) / 400, 15, c, 0);
      const v = (c[0] + c[1] + c[2]) / 3;
      jan += v / 400;
      if (v > 140) light++;
    }
    // a winter crowd is dark: hardly a light coat in it
    expect(jan).toBeLessThan(75);
    expect(light).toBe(0);
  });
});

describe.skipIf(!have)('on the real city', () => {
  let nav;
  let places;
  const chunks = new Map();
  const read = new Set();
  const need = (x, z, r) => {
    for (let j = Math.floor((-z - r) / 250); j <= Math.floor((-z + r) / 250); j++) {
      for (let i = Math.floor((x - r) / 250); i <= Math.floor((x + r) / 250); i++) {
        const k = `${i}_${j}`;
        if (read.has(k)) continue;
        read.add(k);
        const c = `${Math.floor(i / 4)}_${Math.floor(j / 4)}`;
        if (!chunks.has(c)) chunks.set(c, existsSync(`${DATA}chunks/${c}.vwz`) ? JSON.parse(gunzipText(readFileSync(`${DATA}chunks/${c}.vwz`))) : null);
        const t = chunks.get(c) && chunks.get(c).tiles[k];
        if (t) places.addTile(k, i, j, t);
      }
    }
  };
  const make = (e, n, hour, day, o = {}) => {
    const S = { 'pedestrians.density': 0.6, 'pedestrians.distance': 200, 'pedestrians.max': 1200, ...(o.set || {}) };
    const ctx = {
      city: { id: 'spb', waterLevel: -2.6, curbHeight: 0.15, tileSize: 250 },
      world: { nav, weather: { temperature: o.temp === undefined ? 20 : o.temp, rain: 0, snow: 0, sunshine: 0.6, factors: { residents: 1, tourists: 1, sitting: 1 } } },
      env: { time: hour, dayOfYear: day, night: 0 },
      settings: { get: (k) => S[k] },
      player: { position: { x: e, y: 0.15, z: -n } },
    };
    need(e, -n, 330);
    return { ctx, crowd: new Crowd(ctx, places) };
  };
  const step = (w, dt) => {
    nav.signals.time += dt;
    nav.occupancy.time += dt;
    w.crowd.update(dt);
    if (w.riders) w.riders.update(dt);
  };

  beforeAll(() => {
    nav = createNav(buildNav(JSON.parse(gunzipText(readFileSync(DATA + 'nav.vwz')))));
    places = new Places({ city: { id: 'spb', landmarks: [] } });
  }, 180000);

  it('parks the wedding cars in a row at the kerb by each place of life.md 3.3, a limousine at the head', () => {
    const limo = BODY[BODY_INDEX.limo];
    // 8.5-10 x 1.9 x 1.5
    expect(limo.L).toBeGreaterThanOrEqual(8.5);
    expect(limo.L).toBeLessThanOrEqual(10);
    const rows = SITES.spb.weddings.flatMap((w) => (w.cars || []).map((c) => ({ ...c, of: w.id })));
    expect(new Set(rows.map((r) => r.of)).size).toBeGreaterThanOrEqual(3);
    let limos = 0;
    let cars = 0;
    for (const site of rows) {
      const out = new Float32Array(REC * 16);
      const row = weddingRow(nav.streets, site, { dayOfYear: 226 }, out);
      expect(row, site.id).not.toBeNull();
      expect(row.n).toBeGreaterThan(0);
      for (let k = 0; k < row.n; k++) {
        const o = k * REC;
        const b = BODY[out[o + P.TYPE]];
        expect(['limo', 'wedcar']).toContain(b.id);
        cars++;
        if (b.id === 'limo') {
          limos++;
          for (let c = 0; c < 3; c++) expect(out[o + P.PAINT + c]).toBeGreaterThan(0.9); // (a white one)
        }
        expect(Math.hypot(out[o + P.X] - site.at[0], out[o + P.Z] + site.at[1])).toBeLessThan(75);
        // nose to tail with a gap
        if (k) expect(row.s[k - 1] - BODY[out[o - REC + P.TYPE]].L - row.s[k]).toBeGreaterThan(0.3);
      }
    }
    expect(limos).toBeGreaterThanOrEqual(3);
    expect(cars).toBeGreaterThanOrEqual(8);
  }, 60000);

  it('brings them on Fridays and Saturdays from noon to six, registers them for the traffic and takes them away', () => {
    expect(weddingSeason(226, 13)).toBeGreaterThan(0.5); // a Friday
    expect(weddingSeason(227, 13)).toBeGreaterThan(0.5);
    for (const d of [224, 225, 228, 229]) expect(weddingSeason(d, 13)).toBe(-1);
    expect(weddingSeason(226, 11.9)).toBe(-1);
    expect(weddingSeason(226, 18)).toBe(-1);
    expect(weddingSeason(226, 13, { rain: 0.6 })).toBe(-1);
    expect(weddingSeason(16, 13)).toBe(-1); // a January Friday or Saturday
    const cars = SITES.spb.weddings.flatMap((w) => w.cars || []);
    const occ = nav.occupancy;
    const n0 = occ.count;
    const pk = new ParkedRows(nav, cars);
    const [e, n] = cars[0].at;
    pk.setDay(226);
    pk.setHour(13, e, -n);
    pk.setWeddings(true, e, -n, 300);
    const held = occ.count - n0;
    expect(held).toBeGreaterThanOrEqual(3);
    pk.setWeddings(false, e + 900, -n, 300); // the player is elsewhere
    expect(occ.count).toBe(n0);
    pk.setWeddings(true, e, -n, 300);
    expect(occ.count - n0).toBe(held);
    pk.clearWeddings();
    expect(occ.count).toBe(n0);
  }, 60000);

  it('brings the cars too when the rain stops while the player stands by: not before his eyes', () => {
    const cars = SITES.spb.weddings.flatMap((w) => w.cars || []);
    const occ = nav.occupancy;
    const n0 = occ.count;
    const pk = new ParkedRows(nav, cars);
    const [e, n] = cars[0].at;
    const held = () => occ.count - n0;
    const at = (on, seen) => pk.setWeddings(on, e + 60, -n, 300, { isVisible: seen, clearStretch() {} });
    pk.setDay(226);
    // the weather of the place comes a moment after the player: still an arrival
    at(false, () => true);
    occ.time += 0.5;
    at(true, () => true);
    const row = held();
    expect(row).toBeGreaterThanOrEqual(3);
    // it rains: nothing vanishes under his eyes; he moves the clock to the next Friday, still wet, and they are gone
    occ.time += 60;
    at(false, () => true);
    expect(held()).toBe(row);
    pk.setDay(233);
    at(false, () => true);
    expect(held()).toBe(0);
    // it dries up an hour later: he looks at the kerb - nothing; he looks away - there they are
    occ.time += 3600;
    for (let k = 0; k < 20; k++) at(true, () => true);
    expect(held()).toBe(0);
    at(true, (x) => x < -500 && x > -526);
    expect(held()).toBe(0);
    at(true, () => false);
    expect(held()).toBeGreaterThanOrEqual(3);
    pk.clearWeddings();
    expect(occ.count).toBe(n0);
  }, 60000);

  it('leaves the other lane to the traffic: nobody moves over behind the parked limousine and stands half across', () => {
    const cars = SITES.spb.weddings.flatMap((w) => w.cars || []);
    const site = cars.find((w) => w.id === 'summer-garden');
    const [x, n] = site.at;
    const z = -n;
    for (const seed of [7, 8]) {
      const sim = new TrafficSim(nav, { seed, capacity: 400 });
      const pk = new ParkedRows(nav, [site]);
      pk.setDay(170);
      pk.setHour(14.5, x, z);
      pk.setWeddings(true, x, z, 300);
      sim.setClock(14.5, 170, { rain: 0, snow: 0 }, 1, { lowBeams: false, wetness: 0 });
      sim.setArea(x, z, 300);
      sim.setPlayer(x, 0, z, false);
      sim.arrive();
      let stall = 0;
      let v = 0;
      let k = 0;
      const seen = new Set();
      for (let t = 0; t < 180; t += 0.05) {
        nav.signals.time += 0.05;
        nav.occupancy.time += 0.05;
        pk.setWeddings(true, x, z, 300);
        sim.step(0.05);
        for (const c of sim.cars) {
          if (Math.hypot(c.x - x, c.z - z) > 90) continue;
          seen.add(c.serial);
          stall = Math.max(stall, c.stall);
          v += c.v;
          k++;
        }
      }
      sim.dispose();
      pk.clearWeddings();
      expect(seen.size).toBeGreaterThan(50);
      expect(stall).toBeLessThan(45); // (two and a half minutes, both lanes shut)
      expect(v / k).toBeGreaterThan(7); // (4 to 7 m/s; some 9 without the row)
    }
  }, 180000);

  it('keeps the walkers by Kazansky Bridge off the asphalt', () => {
    const w = make(605, -370, 18, 200);
    const c = w.crowd;
    let road = 0;
    let all = 0;
    for (let t = 0; t < 40; t += 0.1) {
      step(w, 0.1);
      if (t < 5 || Math.round(t * 10) % 5) continue;
      for (let i = 0; i < c.cap; i++) {
        if (c.mode[i] !== MODE.WALK || Math.hypot(c.x[i] - 605, c.z[i] - 370) > 90) continue;
        all++;
        // (who crosses a street is on its asphalt by right)
        if (!c.cursors[i].onStep && places.blockedAt(c.x[i], c.z[i]) === BLOCK.ROADWAY) road++;
      }
    }
    expect(all).toBeGreaterThan(3000);
    // 3.9 % before; what is left are people who walk out of a yard and over its mouth
    expect(road / all).toBeLessThan(0.02);
  }, 240000);

  it('walks nobody on the second line of a footway that is mapped on its own', () => {
    const { crowd: c } = make(605, -370, 18, 200);
    const g = nav.streets;
    // the stub of pavement of Nevsky over the mouth of the canal embankment
    let twins = 0;
    let longest = 0;
    for (let e = 0; e < g.edgeCount; e++) {
      if (((g.deFlags[2 * e] | g.deFlags[2 * e + 1]) & DE.DRIVE) === 0) continue;
      for (let s = 1; s < 3; s++) {
        if (!c.walk.walkable(e, s) || !c._twin(3 * e + s)) continue;
        twins++;
        longest = Math.max(longest, g.edgeLen[e]);
        expect(c.median(3 * e + s)).toBe(true);
      }
    }
    expect(twins).toBeGreaterThan(300);
    // (short pieces only: a long pavement beside a footway may well be a second one)
    expect(longest).toBeLessThanOrEqual(40);
  }, 60000);

  it('puts a hussar or a courtier beside some of the costumed pairs', () => {
    const kinds = new Set();
    let pairs = 0;
    for (const day of [200, 220, 227]) {
      const { crowd: c } = make(10, -50, 14, day);
      for (let k = 0; k < 20; k++) c.update(1 / 30);
      const of = (kind) => {
        const r = [];
        for (let i = 0; i < c.cap; i++) if (c.mode[i] !== MODE.FREE && c.kind[i] === kind) r.push(i);
        return r;
      };
      const peters = of(KIND.PETER);
      const third = [...of(KIND.HUSSAR), ...of(KIND.COURTIER)];
      pairs += peters.length;
      expect(third.length).toBeLessThanOrEqual(peters.length);
      for (const i of third) {
        kinds.add(c.kind[i]);
        const d = Math.min(...peters.map((j) => Math.hypot(c.x[i] - c.x[j], c.z[i] - c.z[j])));
        expect(d).toBeGreaterThan(0.6);
        expect(d).toBeLessThan(2);
      }
    }
    expect(pairs).toBeGreaterThanOrEqual(6);
    expect(kinds.size).toBe(2);
  }, 120000);

  it('lines people up in the Great Courtyard of the Hermitage as well as at its gates', () => {
    const count = (c, id) => {
      let n = 0;
      for (const [k, f] of c.fixed) if (k.startsWith(`queue:${id}:`) && f.wanted && f.agent >= 0) n++;
      return n;
    };
    const yard = make(-120, 165, 13, 226);
    for (let k = 0; k < 60; k++) yard.crowd.update(1 / 30);
    const a = [count(yard.crowd, 'hermitage-yard'), count(yard.crowd, 'hermitage')];
    expect(a[0]).toBeGreaterThan(30);
    expect(a[0]).toBeGreaterThan(a[1]);
    // from the square the queue at the gates is the long one
    const gate = make(-20, 40, 13, 226);
    for (let k = 0; k < 60; k++) gate.crowd.update(1 / 30);
    expect(count(gate.crowd, 'hermitage')).toBeGreaterThan(count(gate.crowd, 'hermitage-yard'));
    // day 229 is a Monday: closed
    const shut = make(-120, 165, 13, 229);
    for (let k = 0; k < 30; k++) shut.crowd.update(1 / 30);
    expect(count(shut.crowd, 'hermitage-yard')).toBe(0);
  }, 120000);

  it('walks the bicycles over Nevsky, counted as walkers by the cars, and rides on behind it', () => {
    const w = make(1535, -640, 18.5, 200, { set: { 'pedestrians.max': 200, 'pedestrians.density': 0.2 } });
    const R = (w.riders = new Riders(w.ctx, w.crowd));
    R.density = 6;
    const g = nav.streets;
    let over = 0;
    let rode = 0;
    let fast = 0;
    const walked = new Set();
    let mounted = 0;
    const was = new Map();
    for (let t = 0; t < 240; t += 0.1) {
      step(w, 0.1);
      for (const r of R.pool) {
        if (!r.live) {
          was.delete(r);
          continue;
        }
        if (r.kind !== RIDER.CYCLIST) {
          expect(r.walk).toBe(0);
          continue;
        }
        const c = r.cur;
        if (c.onConn && R._over(c.de) === c.next) {
          over++;
          if (r.walk < 1) rode++;
          else expect(nav.occupancy.pedsAt(g.endNode(c.de))).toBeGreaterThan(0);
        }
        if (r.walk === 1) {
          walked.add(r);
          if (r.v > 1.7) fast++;
        }
        if (was.get(r) > 0 && r.walk === 0) mounted++;
        was.set(r, r.walk);
      }
    }
    expect(over).toBeGreaterThan(100);
    expect(rode).toBe(0);
    expect(fast).toBe(0);
    expect(walked.size).toBeGreaterThan(2);
    expect(mounted).toBeGreaterThan(2);
    // nobody is left on the crossings when the riders are gone
    R.dispose();
    let left = 0;
    for (let e = 0; e < g.edgeCount; e++) if (/невский/i.test(g.nameOf(e) || '')) left += nav.occupancy.pedsCrossing(2 * e) + nav.occupancy.pedsCrossing(2 * e + 1);
    w.crowd.dispose && w.crowd.dispose();
    expect(left).toBeLessThan(60);
  }, 240000);
});

describe('people beside the front of a hand-built landmark', () => {
  it('the band of the pavement keeps clear of its columns, and nothing changes where nothing stands out', () => {
    // a lane along +x at z = 1.4, the front at z = 0, a pedestal at x = 5 out to z = 0.86
    const model = { x: 0, z: 0, radius: 16 };
    const self = {
      ctx: { world: { landmarks: { ids: ['m'], get: () => model }, collision: { blocked: (x, z, r) => Math.abs(x - 5) < 0.9 + r && z < 0.86 + r } } },
      walk: { sample: (wd, s, lat, out) => Object.assign(out, { x: s - 12, z: 1.4, hx: 1, hz: 0 }) },
    };
    const band = { lo: -1.5, hi: 1.5 };
    Crowd.prototype._clearOfModels.call(self, 0, 24, band);
    expect(1.4 + band.lo).toBeGreaterThan(1.1);
    expect(band.lo).toBeLessThan(0.1);
    expect(band.hi).toBe(1.5);
    model.x = 400;
    const free = { lo: -1.5, hi: 1.5 };
    Crowd.prototype._clearOfModels.call(self, 0, 24, free);
    expect(free).toEqual({ lo: -1.5, hi: 1.5 });
  });

  it('the driveways of the Mertens House and the House with Towers run through their gateways', () => {
    const file = new URL('../public/data/spb/nav.vwz', import.meta.url);
    if (!existsSync(file)) return;
    const raw = readFileSync(file);
    const json = JSON.parse((raw[0] === 0x1f ? gunzipSync(raw) : raw).toString('utf8'));
    const g = buildNav(json, { moves: DRIVE_MOVES.spb }).streets;
    // every point of the list is in the data and has moved
    const nodes = new Set();
    for (let i = 0; i < g.vx.length; i++) nodes.add(`${Math.round(g.vx[i] * 10)},${Math.round(-g.vz[i] * 10)}`);
    for (const [x, y, u, v] of DRIVE_MOVES.spb) {
      expect(nodes.has(`${u},${v}`), `${u},${v}`).toBe(true);
      expect(nodes.has(`${x},${y}`), `${x},${y}`).toBe(false);
    }
    // the gateway of Mertens is shut to through traffic; lengths follow the points
    let gates = 0;
    for (let k = 0; k < g.edgeCount; k++) {
      const a = g.edgeV0[k];
      const b = g.edgeV0[k + 1] - 1;
      if (Math.hypot(g.vx[a] - 345.9, -g.vz[a] + 366.8) > 1.6 || !(g.deFlags[2 * k] & DE.DRIVE)) continue;
      expect(g.vs[b]).toBeCloseTo(g.edgeLen[k], 3);
      if (g.edgeFlags[k] & EDGE.GATED) {
        gates++;
        expect(g.deFlags[2 * k] & DE.PUBLIC).toBe(0);
      }
    }
    expect(gates).toBe(2);
  }, 60000);
});
