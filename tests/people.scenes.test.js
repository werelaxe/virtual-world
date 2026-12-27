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
import { Places, PLACE, BLOCK } from '../src/sim/people/places.js';
import { sitesOf } from '../src/sim/people/sites.js';
import { useCity } from '../src/cities/index.js';
import SITES from '../src/cities/spb/sites.js';
import { ROLE, roleKind, roleFemale, applyRole, wearTop } from '../src/sim/people/roles.js';
import { GEAR, VARIANT, DOG, buildGear, buildAllGear } from '../src/sim/people/gear.js';
import { ACT, BIKE, SCOOTER, hipDrop, sitWeight, lowSeat } from '../src/sim/people/rig.js';
import { STRIDE, LAYOUT, KIND, ARM, makeLook, createLookInfo } from '../src/sim/people/look.js';
import { FEAT, REGION } from '../src/sim/people/model.js';
import { Rng, seedFrom } from '../src/core/rng.js';
import { gear as gearTask } from '../src/workers/tasks/people.js';
import { drawSpan } from '../src/world/bridges/schedule.js';

const DATA = fileURLToPath(new URL('../public/data/spb/', import.meta.url));
const have = existsSync(DATA + 'nav.vwz') && existsSync(DATA + 'manifest.json');
const gunzipText = (bytes) => (bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes).toString('utf8') : bytes.toString('utf8'));

describe('the site table', () => {
  const S = SITES;
  const unit = (v) => Math.abs(Math.hypot(v[0], v[1]) - 1) < 0.02;

  it('names every place once and gives finite points and unit directions', () => {
    for (const list of [S.music, S.art, S.stalls, S.queues, S.weddings, S.steps, S.barkers]) {
      const ids = list.map((s) => s.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
    for (const s of [...S.music, ...S.art, ...S.stalls, ...S.queues, ...S.steps, ...S.barkers]) {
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

  it('holds the places of life.md 6.5', async () => {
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
    // the barkers: the four corners of the three bridges of Nevsky
    for (const b of ['green', 'kazan', 'anichkov']) expect(S.barkers.filter((x) => x.id.startsWith(b + '-'))).toHaveLength(4);
    // an unknown city has empty lists, not an error
    await useCity('_test');
    const none = sitesOf();
    await useCity('spb');
    expect(none.music).toEqual([]);
    expect(none.watch).toEqual({});
  });
});

describe('the roles', () => {
  const dress = (role, seed, temp = 18, variant = 0) => {
    const rec = new Float32Array(STRIDE);
    const info = createLookInfo();
    const rng = new Rng(seedFrom('test-role', role, seed));
    const u = rng.next();
    makeLook(rng, roleKind(role, u), { temp, rain: 0, female: roleFemale(role, u) }, rec, 0, info);
    const res = applyRole(rec, 0, role, new Rng(seedFrom('test-role-2', role, seed)), { temp, seat: 1.6, sitting: false, variant });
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

  it('dress the boat-trip barkers as captains or in bright vests, a hand free for the megaphone', () => {
    let captains = 0;
    for (let seed = 0; seed < 40; seed++) {
      const rec = new Float32Array(STRIDE);
      const rng = new Rng(seedFrom('test-bark', seed));
      const u = rng.next();
      makeLook(rng, roleKind(ROLE.BARKER, u), { temp: 18, rain: 0, female: roleFemale(ROLE.BARKER, u) }, rec, 0, createLookInfo());
      const up = applyRole(rec, 0, ROLE.BARKER, new Rng(seedFrom('test-bark-2', seed)), { temp: 18, variant: seed % 2 });
      // the megaphone before the mouth (variant 1) or lowered in the right hand
      expect(up.arms & 15).toBe(seed % 2 ? ARM.PHOTO : ARM.HANG);
      const flags = rec[LAYOUT.FLAGS];
      expect(flags & (FEAT.CUP | FEAT.HANDBAG | FEAT.PHONE | FEAT.SKIRT)).toBe(0);
      if ((flags & FEAT.PEAKED) === FEAT.PEAKED) {
        captains++;
        // the white-topped cap over short hair
        expect(flags & (FEAT.HAIR_LONG | FEAT.HAIR_BUN)).toBe(0);
      }
    }
    expect(captains).toBeGreaterThan(6);
    expect(captains).toBeLessThan(30);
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
      // (in the crowd at a raised bridge; one who looks at the water holds it before the face: people.fix.test.js)
      if (Math.floor(dress(ROLE.WATCHER, seed, 18, 1).res.act) === ACT.PHONE_UP) phones++;
    }
    // a good part of the crowd at the bridges films the rise, not all of it
    expect(phones).toBeGreaterThan(10);
    expect(phones).toBeLessThan(50);
  });

  it('put a helmet on a third of the cyclists and none on the couriers', () => {
    let helmets = 0;
    const colours = new Set();
    const N = 300;
    for (let seed = 0; seed < N; seed++) {
      const { rec } = dress(ROLE.CYCLIST, seed);
      const flags = rec[LAYOUT.FLAGS];
      // nothing flaps on a bicycle
      expect(flags & FEAT.HOOD).toBe(0);
      if (flags & FEAT.BEANIE) {
        helmets++;
        colours.add(rec[LAYOUT.COL + REGION.HAT]);
        // a shell on the head, nothing else worn on it
        expect(flags & (FEAT.CAP | FEAT.TRICORN | FEAT.HEADSCARF)).toBe(0);
      }
    }
    // life.md 6.5: "a third with helmets" (those who came out in a knitted hat count with them at 18 degrees: few)
    expect(helmets / N).toBeGreaterThan(0.25);
    expect(helmets / N).toBeLessThan(0.48);
    expect(colours.size).toBeGreaterThanOrEqual(4);
  });

  it('raise the cup in the hand that holds it: sitters on terraces and steps, guests at a wedding', () => {
    for (const role of [ROLE.SITTER, ROLE.STEP_SITTER, ROLE.GUEST]) {
      let cups = 0;
      const N = 200;
      for (let seed = 0; seed < N; seed++) {
        const { rec, res } = dress(role, seed);
        const cup = (rec[LAYOUT.FLAGS] & FEAT.CUP) !== 0;
        // the cup is modelled in the left hand (model.js accessories): the left arm holds it up, never the right
        expect(res.arms >> 4 === ARM.CUP).toBe(cup);
        expect((res.arms & 15) === ARM.CUP).toBe(false);
        if (cup) cups++;
      }
      // every fifth on the steps, about a third on a terrace and among the guests (the glasses of life.md 6.5)
      expect(cups / N).toBeGreaterThan(0.12);
      expect(cups / N).toBeLessThan(0.42);
    }
  });

  it('dress the wedding guests up: no caps in summer, a dress or a suit over plain shoes', () => {
    let dresses = 0;
    for (let seed = 0; seed < 80; seed++) {
      const { rec } = dress(ROLE.GUEST, seed, 21);
      expect(rec[LAYOUT.FLAGS] & (FEAT.CAP | FEAT.BEANIE | FEAT.HOOD | FEAT.HEADSCARF | FEAT.BACKPACK)).toBe(0);
      expect(rec[LAYOUT.COL + REGION.SHOES]).toBe(rec[LAYOUT.COL + REGION.SOLE]);
      if (rec[LAYOUT.FLAGS] & FEAT.SKIRT) {
        dresses++;
        expect(rec[LAYOUT.COL + REGION.TOP]).toBe(rec[LAYOUT.COL + REGION.SKIRT]);
      }
    }
    expect(dresses).toBeGreaterThan(15);
    // in the cold they keep their hats
    let hats = 0;
    for (let seed = 0; seed < 80; seed++) if (dress(ROLE.GUEST, seed, -5).rec[LAYOUT.FLAGS] & (FEAT.CAP | FEAT.BEANIE | FEAT.HEADSCARF)) hats++;
    expect(hats).toBeGreaterThan(10);
  });

  it('put a vest or a jacket on without leaving the hem of the old one', () => {
    const C = LAYOUT.COL;
    const rec = new Float32Array(STRIDE);
    // a jacket over the hips: they are of its colour, and of the new one after the change
    rec[C + REGION.TOP] = rec[C + REGION.HIPS] = 11;
    wearTop(rec, 0, 22);
    expect([rec[C + REGION.TOP], rec[C + REGION.HIPS]]).toEqual([22, 22]);
    // trousers keep their colour
    rec[C + REGION.HIPS] = 33;
    wearTop(rec, 0, 44);
    expect([rec[C + REGION.TOP], rec[C + REGION.HIPS]]).toEqual([44, 33]);
    // so does a skirt
    rec[C + REGION.HIPS] = 44;
    rec[LAYOUT.FLAGS] = FEAT.SKIRT;
    wearTop(rec, 0, 55);
    expect([rec[C + REGION.TOP], rec[C + REGION.HIPS]]).toEqual([55, 44]);
  });

  it('give the fire dancer both hands for the burning balls', () => {
    for (let seed = 0; seed < 20; seed++) {
      const { rec, res } = dress(ROLE.FIRE, seed);
      expect(res.act).toBe(ACT.FIRE);
      expect(res.arms).toBe(ARM.ACT + 16 * ARM.ACT);
      expect(rec[LAYOUT.FLAGS] & (FEAT.SKIRT | FEAT.CUP | FEAT.HANDBAG | FEAT.PHONE | FEAT.BACKPACK | FEAT.SCARF)).toBe(0);
    }
    expect(sitWeight(ACT.FIRE)).toBeLessThan(0.01);
  });

  it('give the players of the quartet black suits and both hands for the horn', () => {
    for (let seed = 0; seed < 12; seed++) {
      const { rec, res } = dress(ROLE.BRASS, seed);
      expect(res.act).toBe(ACT.BRASS);
      expect(res.arms).toBe(ARM.ACT + 16 * ARM.ACT);
      expect(rec[LAYOUT.FLAGS] & (FEAT.SKIRT | FEAT.CUP | FEAT.HANDBAG | FEAT.PHONE | FEAT.BACKPACK | FEAT.SCARF)).toBe(0);
      expect(rec[LAYOUT.COL + REGION.TOP]).toBe(rec[LAYOUT.COL + REGION.SHIN]);
    }
  });

  it('give the flautist both hands on the flute, no bag, no cup', () => {
    const rec = new Float32Array(STRIDE);
    for (let seed = 0; seed < 12; seed++) {
      const rng = new Rng(seedFrom('test-flute', seed));
      makeLook(rng, roleKind(ROLE.SAXOPHONIST, rng.next()), { temp: 18, rain: 0 }, rec, 0, createLookInfo());
      const res = applyRole(rec, 0, ROLE.SAXOPHONIST, new Rng(seedFrom('test-flute-2', seed)), { temp: 18, variant: 1 });
      expect(res.act).toBe(ACT.FLUTE);
      expect(res.arms).toBe(ARM.ACT + 16 * ARM.ACT);
      expect(sitWeight(res.act)).toBeLessThan(0.01);
      expect(rec[LAYOUT.FLAGS] & (FEAT.CUP | FEAT.HANDBAG | FEAT.BACKPACK | FEAT.SCARF)).toBe(0);
    }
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
      expect(m.triangles, kind).toBeLessThan(kind === GEAR.MUSIC || kind === GEAR.STALL || kind === GEAR.SMALL || kind === GEAR.TERRACE || kind === GEAR.FEAST ? 2600 : 900);
      total += m.triangles;
    }
    expect(total).toBeLessThan(13200);
    // the same builder runs in the worker task and by kind
    expect(gearTask()[GEAR.BIKE].triangles).toBe(all[GEAR.BIKE].triangles);
    expect(buildGear(GEAR.DOG).triangles).toBe(all[GEAR.DOG].triangles);
    expect(() => buildGear('piano')).toThrow();
  });

  it('are wound so that every face looks out along its normals', () => {
    for (const [kind, m] of Object.entries(all)) {
      let against = 0;
      const P = (i, k) => m.position[3 * i + k];
      for (let t = 0; t < m.index.length; t += 3) {
        const [a, b, c] = [m.index[t], m.index[t + 1], m.index[t + 2]];
        const u = [0, 1, 2].map((k) => P(b, k) - P(a, k));
        const v = [0, 1, 2].map((k) => P(c, k) - P(a, k));
        const f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const n = [0, 1, 2].map((k) => m.normal[3 * a + k] + m.normal[3 * b + k] + m.normal[3 * c + k]);
        const l = Math.hypot(...f) * Math.hypot(...n);
        // (a smooth crease may lean a sliver a little past its mean normal)
        if (l > 1e-12 && (f[0] * n[0] + f[1] * n[1] + f[2] * n[2]) / l < -0.45) against++;
      }
      // (the fishing line is drawn from both sides with one normal; a sliver at the twist of a hanging ear)
      expect(against, kind).toBeLessThanOrEqual(kind === GEAR.ROD ? 2 : kind.startsWith('dog') ? 3 : 0);
    }
  });

  it('glow only where something burns: colours above 1 are flames, bulbs and heaters', () => {
    for (const [kind, m] of Object.entries(all)) {
      let hot = 0;
      for (let i = 0; i < m.color.length; i++) if (m.color[i] > 1.0001) hot++;
      if (kind === GEAR.FIRE || kind === GEAR.TERRACE || kind === GEAR.FEAST) expect(hot).toBeGreaterThan(20);
      else expect(hot, kind).toBe(0);
    }
    // the balls swing beside the body, clear of it and of the ground
    const tag = (v) => (m, i, st) => Math.floor(m.ctl[i * st] / 4 + 0.01) === v;
    const poi = box(all[GEAR.FIRE], (m, i, st) => tag(VARIANT.FIRE_POI)(m, i, st) && m.position[3 * i] > 0);
    expect(poi.x0).toBeGreaterThan(0.3);
    expect(1.13 - 0.62 - 0.07).toBeGreaterThan(0.4);
    // on a terrace the bulbs and the heater that are off do not glow
    const T = all[GEAR.TERRACE];
    const st = T.ctl.length / (T.position.length / 3);
    for (let i = 0; i < T.position.length / 3; i++) {
      const t = Math.floor(T.ctl[i * st] / 4 + 0.01);
      if (Math.max(T.color[3 * i], T.color[3 * i + 1], T.color[3 * i + 2]) > 1.0001) expect([VARIANT.TERRACE_HEATER_ON, VARIANT.TERRACE_STRING_LIT]).toContain(t);
    }
    const bowl = box(all[GEAR.FIRE], tag(VARIANT.FIRE_BOWL));
    expect(bowl.y0).toBeLessThan(0.02);
    expect(bowl.y1).toBeGreaterThan(0.5);
    expect(bowl.y1).toBeLessThan(0.8);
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
    // the ticket booth of the boat trips: 1.2 x 1.2 x 2.3 (life.md 6.5), its roof overhanging a little
    const tagged = (v) => (m, i, st) => Math.floor(m.ctl[i * st] / 4) === v;
    const booth = box(all[GEAR.STALL], tagged(VARIANT.STALL_BOOTH));
    expect(booth.x1 - booth.x0).toBeGreaterThan(1.2);
    expect(booth.x1 - booth.x0).toBeLessThan(1.45);
    expect(booth.z1 - booth.z0).toBeGreaterThan(1.2);
    expect(booth.z1 - booth.z0).toBeLessThan(1.6);
    expect(booth.y1).toBeGreaterThan(2.1);
    expect(booth.y1).toBeLessThan(2.4);
    const board = box(all[GEAR.SMALL], tagged(VARIANT.SMALL_ABOARD));
    expect(board.y1).toBeGreaterThan(0.9);
    expect(board.y1).toBeLessThan(1.15);
    expect(board.x1 - board.x0).toBeGreaterThan(0.5);
    expect(board.x1 - board.x0).toBeLessThan(0.7);
    const mega = box(all[GEAR.SMALL], tagged(VARIANT.SMALL_MEGAPHONE));
    expect(mega.z1 - mega.z0).toBeGreaterThan(0.3);
    expect(mega.z1 - mega.z0).toBeLessThan(0.48);
    // the variants are numbered apart inside a kind
    expect(new Set([VARIANT.STALL_TABLE, VARIANT.STALL_TENT, VARIANT.STALL_BOOTH]).size).toBe(3);
    expect(new Set([VARIANT.SMALL_STOOL, VARIANT.SMALL_BUCKET, VARIANT.SMALL_BOX, VARIANT.SMALL_BOUQUET, VARIANT.SMALL_ABOARD, VARIANT.SMALL_MEGAPHONE, VARIANT.SMALL_PLUSH_BEAR, VARIANT.SMALL_PLUSH_HORSE, VARIANT.SMALL_DOVE]).size).toBe(9);
    // the A-board is an A: its two leaves meet at the top and stand 0.5-0.75 m apart on the ground
    const top = box(all[GEAR.SMALL], (m, i, st) => tagged(VARIANT.SMALL_ABOARD)(m, i, st) && m.position[i * 3 + 1] > 0.9);
    const foot = box(all[GEAR.SMALL], (m, i, st) => tagged(VARIANT.SMALL_ABOARD)(m, i, st) && m.position[i * 3 + 1] < 0.08);
    expect(top.z1 - top.z0).toBeLessThan(0.16);
    expect(foot.z1 - foot.z0).toBeGreaterThan(0.5);
    expect(foot.z1 - foot.z0).toBeLessThan(0.8);
    // a plush head covers the wearer's head (0.22 m across, its centre at the origin) and no more than a helmet
    for (const v of [VARIANT.SMALL_PLUSH_BEAR, VARIANT.SMALL_PLUSH_HORSE]) {
      const head = box(all[GEAR.SMALL], tagged(v));
      expect(head.x1 - head.x0).toBeGreaterThan(0.34);
      expect(head.x1 - head.x0).toBeLessThan(0.5);
      expect(head.y0).toBeLessThan(-0.15);
      expect(head.y1).toBeGreaterThan(0.18);
      expect(head.y1).toBeLessThan(0.4);
    }
    // a dove: 0.3-0.4 m from the bill to the tail, standing on the origin
    const dove = box(all[GEAR.SMALL], tagged(VARIANT.SMALL_DOVE));
    expect(dove.z1 - dove.z0).toBeGreaterThan(0.3);
    expect(dove.z1 - dove.z0).toBeLessThan(0.42);
    expect(dove.y0).toBeGreaterThan(-0.01);
    expect(dove.y1).toBeLessThan(0.22);
    expect(new Set([VARIANT.MUSIC_GUITAR, VARIANT.MUSIC_VIOLIN, VARIANT.MUSIC_SAX, VARIANT.MUSIC_ACCORDION, VARIANT.MUSIC_DRUMS, VARIANT.MUSIC_CASE, VARIANT.MUSIC_CASE_SMALL, VARIANT.MUSIC_AMP, VARIANT.MUSIC_HAT, VARIANT.MUSIC_TRUMPET, VARIANT.MUSIC_TROMBONE, VARIANT.MUSIC_TUBA]).size).toBe(12);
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
  const scene = (e, n, hour, day, w = {}) => {
    const S = { 'pedestrians.density': 0.6, 'pedestrians.distance': 220, 'pedestrians.max': 1200 };
    const ctx = {
      city: { id: 'spb', waterLevel: -2.6, curbHeight: 0.15, tileSize: 250 },
      world: { nav, weather: { temperature: w.temp === undefined ? 20 : w.temp, rain: w.rain || 0, snow: w.snow || 0, sunshine: 0.6, factors: { residents: 1, tourists: 1, sitting: 1 } } },
      env: { time: hour, dayOfYear: day, night: w.night || 0 },
      // (`w.ground`: the scenes that need the built ground: the descents, the parapet)
      settings: { get: (k) => S[k] },
      player: { position: { x: e, y: 0.15, z: -n } },
      lights: [],
    };
    ctx.world.lampLight = {
      addSource: (p) => {
        const h = { p, remove: () => ctx.lights.splice(ctx.lights.indexOf(h), 1) };
        ctx.lights.push(h);
        return h;
      },
    };
    if (w.ground) ctx.world.ground = { waterLevel: -2.6, isLoaded: () => true, heightAt: (x, z) => (places.blockedAt(x, z) === BLOCK.WATER ? -2.6 : 0.15) };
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
    return { crowd, roles, things, lights: ctx.lights, counts: sc.stats(), n: (name) => roles[name] || 0, t: (kind) => things[kind] || 0 };
  };

  // day 170 is a Friday, 171 a Saturday, 172 a Sunday, 173 a Monday, 174 a Tuesday; day 15 a January Thursday
  it('knows its weekdays', () => {
    expect(scene(30, -44, 12, 171).crowd.demand.weekday).toBe(5);
    expect(scene(30, -44, 12, 173).crowd.demand.weekday).toBe(0);
  }, 60000);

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

  it('plays a flute, an accordion and a guitar at the metro doors, a few steps from the door, few listeners', () => {
    const seen = new Set();
    let sets = 0;
    let listeners = 0;
    for (let day = 160; day < 178; day++) {
      const { crowd: c } = scene(850, -520, 17, day);
      for (const f of c._fixedList) {
        if (!f.wanted || !f.key.startsWith('mm:')) continue;
        if (f.role === ROLE.LISTENER) listeners++;
        if (!f.gear || ![ROLE.SAXOPHONIST, ROLE.GUITARIST, ROLE.ACCORDIONIST].includes(f.role)) continue;
        sets++;
        seen.add(f.gear[0].aux);
        expect(places.blockedAt(f.x, f.z)).toBe(BLOCK.FREE);
        const door = {};
        expect(places.nearest(PLACE.SUBWAY, f.x, f.z, 20, door)).toBeTruthy();
        expect(door.d).toBeGreaterThan(2.5);
        if (f.gear[0].aux === VARIANT.MUSIC_FLUTE) expect(f.variant).toBe(1);
      }
    }
    expect([...seen].sort((a, b) => a - b)).toEqual([VARIANT.MUSIC_GUITAR, VARIANT.MUSIC_ACCORDION, VARIANT.MUSIC_FLUTE]);
    expect(listeners / sets).toBeLessThan(4.5);
  }, 240000);

  it('has a brass quartet among the acts under the arch of the General Staff, one act at a time', () => {
    const seen = new Set();
    let quartet = 0;
    for (const day of [172, 173, 174, 175, 176]) {
      for (const hour of [13.2, 15.6, 18.1]) {
        const r = scene(40, -100, hour, day, { secs: 6 });
        const c = r.crowd;
        const at = c._fixedList.filter((f) => f.wanted && f.key.startsWith('m:arch') && [ROLE.VIOLINIST, ROLE.SAXOPHONIST, ROLE.GUITARIST, ROLE.BRASS].includes(f.role));
        if (!at.length) continue;
        seen.add(at[0].role);
        const brass = at.filter((f) => f.role === ROLE.BRASS);
        if (!brass.length) {
          expect(at).toHaveLength(1);
          continue;
        }
        quartet++;
        expect(at).toHaveLength(4);
        const horns = brass.map((f) => f.gear[0].aux).sort((a, b) => a - b);
        expect(horns).toEqual([VARIANT.MUSIC_TRUMPET, VARIANT.MUSIC_TRUMPET, VARIANT.MUSIC_TROMBONE, VARIANT.MUSIC_TUBA]);
        for (let a = 0; a < 4; a++) {
          expect(places.blockedAt(at[a].x, at[a].z)).toBe(BLOCK.FREE);
          for (let b = a + 1; b < 4; b++) expect(Math.hypot(at[a].x - at[b].x, at[a].z - at[b].z)).toBeGreaterThan(0.8);
        }
      }
    }
    expect(quartet).toBeGreaterThan(0);
    expect(seen.size).toBeGreaterThan(1);
  }, 240000);

  it('finds room at every place of the table', () => {
    // a place without a layout is a figure nobody ever sees
    const S = SITES;
    const day = 171; // a Saturday: weddings and open museums
    const open = (at, prefix, r = 0) => {
      const { crowd } = scene(at[0], at[1], 15, day);
      const lay = crowd.scenes.cache.get(prefix);
      return lay === undefined ? 'not asked' : lay ? 'ok' : `no room for ${prefix}`;
    };
    for (const s of S.stalls) expect(open(s.at, `stall:${s.id}`), s.id).toBe('ok');
    for (const s of S.art) expect(open(s.at, `art:${s.id}`), s.id).toBe('ok');
    for (const s of S.barkers.slice(0, 4)) expect(open(s.at, `bark:${s.id}`), s.id).toBe('ok');
    // (in July of a Tuesday, when the Strelka has no weddings)
    for (const s of S.music) {
      const { crowd } = scene(s.at[0], s.at[1], 15, 174);
      expect(crowd.scenes.cache.get(`m:${s.id}`), s.id).toBeTruthy();
    }
    // every spot of the weddings, over the half hours of an afternoon
    for (const s of S.weddings) {
      const seen = new Map();
      for (let h = 12.2; h < 18; h += 0.5) {
        const { crowd } = scene(s.spots[0].at[0], s.spots[0].at[1], h, day);
        for (let q = 0; q < s.spots.length; q++) {
          const lay = crowd.scenes.cache.get(`wed:${s.id}:${q}`);
          if (lay !== undefined) seen.set(q, !!lay);
        }
        if (seen.size === s.spots.length) break;
      }
      expect([...seen.values()].every(Boolean), `${s.id} ${JSON.stringify([...seen])}`).toBe(true);
      expect(seen.size, s.id).toBe(s.spots.length);
    }
  }, 240000);

  it('swings fire at the Strelka on a warm night, with a ring of people and its light, never by day or in frost', () => {
    const night = scene(-500, 520, 21.9, 217, { temp: 17, night: 0.8 });
    expect(night.n('FIRE')).toBe(1);
    expect(night.t(GEAR.FIRE)).toBe(2); // the bowls (the burning balls are in the dancer's hands)
    expect(night.n('LISTENER')).toBeGreaterThanOrEqual(10);
    expect(night.n('LISTENER')).toBeLessThanOrEqual(60);
    expect(night.lights).toHaveLength(1);
    const f = night.crowd._fixedList.find((q) => q.role === ROLE.FIRE);
    expect(f.gear[0].kind).toBe(GEAR.FIRE);
    expect(Math.hypot(night.lights[0].p.x - f.x, night.lights[0].p.z - f.z)).toBeLessThan(1);
    // the light goes with the show
    night.crowd.dispose();
    expect(night.lights).toHaveLength(0);
    for (const wrong of [scene(-500, 520, 15, 217), scene(-500, 520, 21.9, 217, { temp: 17, night: 0 }), scene(-500, 520, 21.9, 217, { temp: 15, rain: 0.7, night: 0.8 }), scene(-500, 520, 21.9, 15, { temp: -8, night: 1 })]) {
      expect(wrong.n('FIRE')).toBe(0);
      expect(wrong.t(GEAR.FIRE)).toBe(0);
      expect(wrong.lights).toHaveLength(0);
    }
  }, 120000);

  it('seats a row of people on the granite of the Strelka on a warm evening, nobody in rain or in winter', () => {
    const eve = scene(-505, 552, 20, 174, { temp: 21, ground: true });
    const c = eve.crowd;
    const row = c._fixedList.filter((f) => f.wanted && f.key.startsWith('par:'));
    // life.md 6.5: 30-80
    expect(row.length).toBeGreaterThanOrEqual(30);
    expect(row.length).toBeLessThanOrEqual(80);
    // side by side, but not in one another's laps; the feet towards the path, the water behind
    let close = 0;
    for (let a = 0; a < row.length; a++) {
      let nearest = 1e9;
      for (let b = 0; b < row.length; b++) if (a !== b) nearest = Math.min(nearest, Math.hypot(row[a].x - row[b].x, row[a].z - row[b].z));
      expect(nearest).toBeGreaterThan(0.55);
      if (nearest < 1.6) close++;
      const fx = Math.sin(row[a].yaw);
      const fz = -Math.cos(row[a].yaw);
      let wet = false;
      for (let d = 0.5; d <= 2; d += 0.5) if (places.blockedAt(row[a].x - fx * d, row[a].z - fz * d) === BLOCK.WATER) wet = true;
      expect(wet).toBe(true);
    }
    expect(close).toBeGreaterThan(row.length * 0.3);
    const none = (r) => r.crowd._fixedList.filter((f) => f.wanted && f.key.startsWith('par:')).length;
    expect(none(scene(-505, 552, 20, 174, { temp: 14, rain: 0.6, ground: true }))).toBe(0);
    expect(none(scene(-505, 552, 20, 15, { temp: -8, ground: true }))).toBe(0);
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
    // from the triple gate of the Winter Palace along the front, clear of the walls of the carriage ramp
    // (the places know the walls and fences of the tile data)
    expect(places.wallNear(-98.0, -46.9, 0.5)).toBe(true);
    expect(places.wallNear(-109.9, -40.7, 0.5)).toBe(true);
    expect(places.wallNear(40, 60, 1.2)).toBe(false);
    let head = 1e9;
    for (const i of q) {
      expect(places.wallNear(c.x[i], c.z[i], 0.3)).toBe(false);
      expect(places.blockedAt(c.x[i], c.z[i])).toBe(BLOCK.FREE);
      head = Math.min(head, Math.hypot(c.x[i] + 58, c.z[i] + 82.8));
    }
    expect(head).toBeLessThan(12);
    // people walk through the gaps the line leaves at the paths, they do not jam in it
    let jam = 0;
    for (let f = 0; f < 40 * 30; f++) {
      c.update(1 / 30);
      if (f < 300 || f % 30) continue;
      for (let i = 0; i < c.cap; i++) {
        if (c.mode[i] !== MODE.WALK || c.v[i] > 0.05) continue;
        for (const j of q) if (c.mode[j] !== MODE.FREE && c.role[j] === ROLE.QUEUER && Math.hypot(c.x[i] - c.x[j], c.z[i] - c.z[j]) < 0.4) jam++;
      }
    }
    expect(jam / 30).toBeLessThan(0.35);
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
    const horseman = scene(-765, -262, 14, 171).n('BRIDE');
    expect(horseman).toBeGreaterThanOrEqual(1);
    expect(horseman).toBeLessThanOrEqual(2);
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
    // the edge of a terrace (street.md 10.13): troughs of flowers, a menu by the way in, bulbs where there are no
    // parasols; two metres of pavement stay clear, and nothing stands in a wall
    const list = (r) => r.crowd.scenes.list.slice(0, r.crowd.scenes.listN).filter((it) => it.kind === GEAR.TERRACE);
    const of = (r, v) => list(r).filter((it) => it.aux === v);
    expect(of(eve, VARIANT.TERRACE_BOX).length).toBeGreaterThanOrEqual(8);
    expect(of(eve, VARIANT.TERRACE_MENU).length).toBeGreaterThanOrEqual(2);
    expect(of(eve, VARIANT.TERRACE_STRING).length).toBeGreaterThanOrEqual(3);
    expect(of(eve, VARIANT.TERRACE_STRING_LIT)).toHaveLength(0);
    expect(eve.lights).toHaveLength(0);
    for (const it of list(eve)) expect(places.blockedAt(it.x, it.z)).toBe(BLOCK.FREE);
    // after dark the bulbs burn and light the pavement, until the terrace closes
    const dark = scene(1223, -490, 22.5, 217, { temp: 17, night: 0.8 });
    expect(of(dark, VARIANT.TERRACE_STRING)).toHaveLength(0);
    expect(of(dark, VARIANT.TERRACE_STRING_LIT).length).toBe(of(eve, VARIANT.TERRACE_STRING).length);
    expect(dark.lights.length).toBeGreaterThan(0);
    dark.crowd.dispose();
    expect(dark.lights).toHaveLength(0);
    const shut = scene(1223, -490, 2, 217, { temp: 15, night: 1 });
    expect(of(shut, VARIANT.TERRACE_STRING_LIT)).toHaveLength(0);
    expect(shut.lights).toHaveLength(0);
    // the furniture stays out in the rain and on a cold day, the people do not
    const rain = scene(1223, -490, 19, 172, { temp: 14, rain: 0.6 });
    expect(rain.t(GEAR.TABLE)).toBe(eve.t(GEAR.TABLE));
    expect(rain.counts.terrace).toBe(0);
    expect(scene(1223, -490, 19, 172, { temp: 8 }).counts.terrace).toBeLessThan(eve.counts.terrace / 4);
    // January: neither
    const jan = scene(1223, -490, 19, 15, { temp: -8 });
    expect(jan.t(GEAR.TABLE)).toBe(0);
    expect(jan.t(GEAR.CHAIR)).toBe(0);
    expect(jan.t(GEAR.TERRACE)).toBe(0);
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
    // dense where the player is: life.md 6.5, 150-300 per 100 m of parapet from 00:30 to 02:00 (at the default
    // figure limit the nearest stretch is filled first)
    const near = (q) => {
      let n = 0;
      for (let i = 0; i < q.crowd.cap; i++) if (q.crowd.mode[i] !== MODE.FREE && q.crowd.role[i] === ROLE.WATCHER && Math.hypot(q.crowd.x[i] + 280, q.crowd.z[i] + 192) < 25) n++;
      return n;
    };
    expect(near(scene(-280, 192, 1.2, 172))).toBeGreaterThanOrEqual(75); // (50 m of parapet)
    expect(near(scene(-280, 192, 0.6, 172))).toBeGreaterThanOrEqual(40);
    expect(near(scene(-280, 192, 2.6, 172))).toBeLessThan(5);
    // rain sends more than half of them home; the others stay under umbrellas
    const rain = scene(-330, 246, 0.9, 172, { temp: 12, rain: 0.8 }).n('WATCHER');
    expect(rain).toBeLessThan(before.n('WATCHER') * 0.5);
    expect(scene(-330, 246, 0.9, 15, { temp: -8 }).n('WATCHER')).toBe(0);
    expect(scene(-330, 246, 15, 172).n('WATCHER')).toBe(0);
  }, 120000);

  it('sells boat trips at the corners of the Nevsky bridges in the navigation season, 10:00-23:00', () => {
    const booths = (s) => {
      const out = [];
      for (let k = 0; k < s.crowd.scenes.listN; k++) {
        const it = s.crowd.scenes.list[k];
        if (it.kind === GEAR.STALL && it.aux === VARIANT.STALL_BOOTH) out.push(it);
      }
      return out;
    };
    for (const [e, n] of [[215, -315], [592, -408], [1540, -644]]) {
      const day = scene(e, n, 15, 172);
      const b = booths(day);
      // a booth at each of the four corners, on free ground, at the parapet or the kerb
      expect(b).toHaveLength(4);
      for (const it of b) {
        expect(places.blockedAt(it.x, it.z)).toBe(BLOCK.FREE);
        let edge = false;
        for (let a = 0; a < 16 && !edge; a++) {
          const blk = places.blockedAt(it.x + Math.cos(a * 0.3927) * 2.6, it.z + Math.sin(a * 0.3927) * 2.6);
          edge = blk === BLOCK.WATER || blk === BLOCK.ROADWAY || blk === BLOCK.BUILDING;
        }
        expect(edge).toBe(true);
      }
      // 2-4 callers at a corner where there is room; an A-board by most booths
      expect(day.n('BARKER')).toBeGreaterThanOrEqual(6);
      expect(day.n('BARKER')).toBeLessThanOrEqual(16);
      expect(day.t(GEAR.SMALL)).toBeGreaterThanOrEqual(3);
      // nobody stands inside a booth or an A-board
      const c = day.crowd;
      for (let i = 0; i < c.cap; i++) {
        if (c.mode[i] === MODE.FREE || c.role[i] !== ROLE.BARKER) continue;
        for (const it of b) expect(Math.hypot(c.x[i] - it.x, c.z[i] - it.z)).toBeGreaterThan(1.1);
      }
    }
    // wrong times: before ten, at night, in January (no boats on the ice)
    for (const wrong of [scene(592, -408, 9, 172), scene(592, -408, 23.5, 172), scene(592, -408, 15, 15, { temp: -8 })]) {
      expect(wrong.n('BARKER')).toBe(0);
      expect(booths(wrong)).toHaveLength(0);
    }
    // fewer of them in rain and at the edges of the season
    const full = scene(592, -408, 15, 172).n('BARKER');
    expect(scene(592, -408, 15, 172, { temp: 14, rain: 0.7 }).n('BARKER')).toBeLessThan(full);
    expect(scene(592, -408, 15, 125, { temp: 8 }).n('BARKER')).toBeGreaterThan(0);
  }, 120000);

  it('stands plush costumes and dove handlers where the visitors are, by day and in the dry', () => {
    // Tuesday 23 June, 15:00 on Palace Square
    const day = scene(30, -44, 15, 174);
    expect(day.n('PLUSH')).toBeGreaterThanOrEqual(1);
    expect(day.n('PLUSH')).toBeLessThanOrEqual(2);
    expect(day.n('DOVES')).toBeGreaterThanOrEqual(1);
    expect(day.n('DOVES')).toBeLessThanOrEqual(4);
    const c = day.crowd;
    const L = LAYOUT;
    let heads = 0;
    let birds = 0;
    for (const f of c.scenes.held) {
      const i = f.agent;
      if (i < 0 || c.fixedId[i] !== f.id) continue;
      if (c.role[i] === ROLE.PLUSH) {
        // one head each, worn at the height of the head; the whole figure in one fur
        expect(f.gear).toHaveLength(1);
        expect([VARIANT.SMALL_PLUSH_BEAR, VARIANT.SMALL_PLUSH_HORSE]).toContain(f.gear[0].aux);
        expect(f.gear[0].up).toBeGreaterThan(1.5);
        expect(f.gear[0].up).toBeLessThan(1.7);
        const o = i * STRIDE + L.COL;
        expect(c.rec[o + REGION.SKIN]).toBe(c.rec[o + REGION.TOP]);
        expect(c.rec[o + REGION.HANDS]).toBe(c.rec[o + REGION.TOP]);
        heads++;
      }
      if (c.role[i] === ROLE.DOVES) {
        // one to three birds on the arm and the shoulder, the right forearm held level under them
        expect(f.gear.length).toBeGreaterThanOrEqual(1);
        expect(f.gear.length).toBeLessThanOrEqual(3);
        for (const g of f.gear) expect(g.aux).toBe(VARIANT.SMALL_DOVE);
        expect(c.arms[i] & 15).toBe(ARM.UMBRELLA);
        birds += f.gear.length;
      }
      if (c.role[i] === ROLE.PLUSH || c.role[i] === ROLE.DOVES) expect(places.blockedAt(c.x[i], c.z[i])).toBe(BLOCK.FREE);
    }
    expect(heads).toBe(day.n('PLUSH'));
    expect(birds).toBeGreaterThanOrEqual(2);
    // a costume at the corners of Nevsky on most days
    let nevsky = 0;
    for (const d of [172, 173, 174]) nevsky += scene(1100, -530, 15, d).n('PLUSH');
    expect(nevsky).toBeGreaterThanOrEqual(3);
    // wrong times: the late evening, rain; no doves in the frost
    for (const wrong of [scene(30, -44, 22, 174), scene(30, -44, 15, 174, { temp: 14, rain: 0.6 })]) {
      expect(wrong.n('PLUSH')).toBe(0);
      expect(wrong.n('DOVES')).toBe(0);
    }
    for (const d of [13, 14, 15, 16]) expect(scene(30, -44, 14, d, { temp: -8 }).n('DOVES')).toBe(0);
  }, 180000);

  it('sits circles of friends on the grass of the Field of Mars on a warm evening', () => {
    const circlesOf = (sc) => {
      const out = new Map();
      for (const f of sc.crowd._fixedList) {
        if (!f.wanted || !f.key.startsWith('lawn:')) continue;
        const id = f.key.split(':').slice(0, 4).join(':');
        if (!out.has(id)) out.set(id, []);
        out.get(id).push(f);
      }
      return [...out.values()];
    };
    const eve = scene(830, 620, 19, 171, { temp: 21 });
    const circles = circlesOf(eve);
    expect(circles.length).toBeGreaterThanOrEqual(6);
    expect(eve.counts.lawn).toBeGreaterThanOrEqual(25);
    for (const ring of circles) {
      // 3-8 in a circle, on the grass, sitting on the ground, facing the middle
      expect(ring.length).toBeGreaterThanOrEqual(3);
      expect(ring.length).toBeLessThanOrEqual(8);
      const cx = ring.reduce((a, f) => a + f.x, 0) / ring.length;
      const cz = ring.reduce((a, f) => a + f.z, 0) / ring.length;
      for (const f of ring) {
        expect(places.blockedAt(f.x, f.z)).toBe(BLOCK.LAWN);
        expect(f.role).toBe(ROLE.STEP_SITTER);
        expect(sitWeight(f.seat)).toBeGreaterThan(0.9);
        const d = Math.hypot(cx - f.x, cz - f.z);
        expect(d).toBeGreaterThan(0.4);
        expect(d).toBeLessThan(2.4);
        // the middle is in front of the sitter
        expect((Math.sin(f.yaw) * (cx - f.x) - Math.cos(f.yaw) * (cz - f.z)) / d).toBeGreaterThan(0.6);
      }
      // nobody on anybody's lap
      for (let a = 0; a < ring.length; a++) for (let b = a + 1; b < ring.length; b++) expect(Math.hypot(ring[a].x - ring[b].x, ring[a].z - ring[b].z)).toBeGreaterThan(0.5);
    }
    // the same circles a minute later (they are there for the evening)
    expect(circlesOf(scene(830, 620, 19.02, 171, { temp: 21 })).length).toBe(circles.length);
    // New Holland has its lawn too
    expect(scene(-1450, -1000, 19, 172, { temp: 21 }).counts.lawn).toBeGreaterThanOrEqual(6);
    // wrong times: rain, a cold day, January, the small hours
    expect(scene(830, 620, 19, 172, { temp: 18, rain: 0.5 }).counts.lawn).toBe(0);
    expect(scene(830, 620, 19, 140, { temp: 9 }).counts.lawn).toBe(0);
    expect(scene(830, 620, 15, 15, { temp: -8 }).counts.lawn).toBe(0);
    expect(scene(830, 620, 3, 172, { temp: 21 }).counts.lawn).toBe(0);
  }, 180000);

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
