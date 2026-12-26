/**
 * People of the city: the pure parts (figure geometry, clothing, densities, places). The crowd on the real
 * navigation data is in people.crowd.test.js.
 */
import { describe, it, expect } from 'vitest';
import { buildFigure, buildUmbrella, visibleTriangles, BONE, FEAT, SKEL } from '../src/sim/people/model.js';
import { makeLook, createLookInfo, STRIDE, LAYOUT, KIND, ARM, unpack, strideOf, strideK } from '../src/sim/people/look.js';
import {
  Demand,
  ZONE,
  GROUP_MEAN,
  bandValue,
  monthOf,
  weekdayOf,
  whiteNights,
  deepWinter,
  streetZone,
  sideFactor,
  metroFactor,
} from '../src/sim/people/demand.js';
import { readTilePlaces, PLACE } from '../src/sim/people/places.js';
import { Rng, seedFrom } from '../src/core/rng.js';

describe('figure geometry', () => {
  const figs = [0, 1, 2, 3].map((l) => buildFigure(l));

  it('has four levels with falling triangle counts, the last a capsule', () => {
    expect(figs[0].triangles).toBeGreaterThan(figs[1].triangles);
    expect(figs[1].triangles).toBeGreaterThan(figs[2].triangles);
    expect(figs[2].triangles).toBeGreaterThan(figs[3].triangles);
    // levels 0 and 1 here are the figures on the boats, every hat and bag counted (the people of the streets have
    // near.js there, with its own budget: people.near.test.js)
    expect(figs[0].triangles).toBeLessThan(7500);
    expect(figs[1].triangles).toBeLessThan(1900);
    expect(figs[2].triangles).toBeLessThan(300);
    expect(figs[3].triangles).toBeLessThan(100);
    for (const f of figs) {
      expect(f.index.length).toBe(f.triangles * 3);
      expect(f.position.length).toBe(f.vertices * 3);
      expect(f.normal.length).toBe(f.vertices * 3);
    }
  });

  it('indexes only existing vertices and carries finite data', () => {
    for (const f of figs) {
      let max = 0;
      for (let k = 0; k < f.index.length; k++) max = Math.max(max, f.index[k]);
      expect(max).toBeLessThan(f.vertices);
      for (const arr of [f.position, f.normal, f.info, f.morph, f.heavy]) {
        for (let k = 0; k < arr.length; k++) if (!Number.isFinite(arr[k])) throw new Error('non-finite vertex data');
      }
    }
  });

  it('binds every vertex to a known bone, in bone-local coordinates of the canonical skeleton', () => {
    const bones = new Set(Object.values(BONE));
    const f = figs[0];
    let headTop = -Infinity;
    let footFront = 0;
    for (let v = 0; v < f.vertices; v++) {
      const b = f.info[v * 4];
      expect(bones.has(b)).toBe(true);
      // plain pieces only (no hats or hair)
      if (f.info[v * 4 + 2] !== 0) continue;
      if (b === BONE.HEAD) headTop = Math.max(headTop, f.position[v * 3 + 1]);
      if (b === BONE.FOOT_L || b === BONE.FOOT_R) footFront = Math.min(footFront, f.position[v * 3 + 2]);
    }
    // the head hangs above the base of the neck, the foot points along -z
    expect(headTop).toBeGreaterThan(SKEL.head * 0.8);
    expect(headTop).toBeLessThan(SKEL.head * 1.25);
    expect(-footFront).toBeGreaterThan(SKEL.footFront * 0.8);
    expect(-footFront).toBeLessThan(SKEL.footFront * 1.4);
  });

  it('masks optional pieces by feature bits', () => {
    const f = figs[0];
    const plain = visibleTriangles(f, 0);
    const dressed = visibleTriangles(f, FEAT.SCARF | FEAT.BACKPACK | FEAT.HAIR_LONG | FEAT.SKIRT);
    expect(plain).toBeGreaterThan(500);
    expect(dressed).toBeGreaterThan(plain);
    // every piece shows for some flags; CAP and TRICORN together are the peaked cap (police, cadets), which
    // hides the baseball cap and the tricorn; BEANIE and TRICORN the hussar's shako (not with CAP: all flags are none)
    const cap = visibleTriangles(f, FEAT.CAP) - plain;
    const tricorn = visibleTriangles(f, FEAT.TRICORN) - plain;
    const peaked = visibleTriangles(f, FEAT.PEAKED) - plain;
    const shako = visibleTriangles(f, FEAT.SHAKO) - plain;
    expect(cap).toBeGreaterThan(100);
    expect(tricorn).toBeGreaterThan(5);
    expect(peaked).toBeGreaterThan(100);
    expect(visibleTriangles(f, 0xffffff) + cap + tricorn + shako).toBe(f.triangles);
    expect(visibleTriangles(f, 0xffffff & ~FEAT.TRICORN)).toBe(f.triangles - tricorn - peaked - shako);
    // the new pieces: a turned-up collar and a ponytail
    expect(visibleTriangles(f, FEAT.COLLAR)).toBeGreaterThan(plain + 20);
    expect(visibleTriangles(f, FEAT.PONYTAIL)).toBeGreaterThan(plain + 50);
  });

  it('keeps the peaked service cap a cap further away (not a beanie): its own piece at levels 1 and 2', () => {
    for (const l of [1, 2]) {
      const f = figs[l];
      const plain = visibleTriangles(f, 0);
      const peaked = visibleTriangles(f, FEAT.PEAKED) - plain;
      // crown, dark band and peak: a few dozen triangles, shown only for the peaked cap
      expect(peaked).toBeGreaterThan(20);
      expect(peaked).toBeLessThan(l === 1 ? 160 : 60);
      // the baseball cap and the headscarf keep theirs a level longer; at level 2 the shader draws them as a beanie
      for (const hat of [FEAT.CAP, FEAT.HEADSCARF]) {
        const n = visibleTriangles(f, hat) - plain;
        if (l === 1) expect(n).toBeGreaterThan(20);
        else expect(n).toBe(0);
      }
    }
  });

  it('keeps every mask and flag an integer a float32 holds exactly (the shader rounds without +0.5)', () => {
    for (const v of Object.values(FEAT)) expect(v).toBeLessThan(2 ** 24);
    let all = 0;
    for (const v of Object.values(FEAT)) all |= v;
    expect(Math.fround(all)).toBe(all);
    for (const f of figs) {
      for (let v = 0; v < f.vertices; v++) {
        const m = f.info[v * 4 + 2];
        expect(Number.isInteger(m) && m >= 0 && m < 2 ** 24).toBe(true);
      }
    }
  });

  it('builds a human head: about an eighth of the height, with a nose standing out of the face', () => {
    const f = figs[0];
    let top = -Infinity;
    let chin = Infinity;
    let nose = 0;
    for (let v = 0; v < f.vertices; v++) {
      if (f.info[v * 4] !== BONE.HEAD || f.info[v * 4 + 2] !== 0) continue;
      const y = f.position[v * 3 + 1];
      const z = f.position[v * 3 + 2];
      top = Math.max(top, y);
      // the face: in front of the neck
      if (z < -0.05) chin = Math.min(chin, y);
      nose = Math.min(nose, z);
    }
    const head = top - chin;
    expect(head / SKEL.height).toBeGreaterThan(1 / 8.5);
    expect(head / SKEL.height).toBeLessThan(1 / 6.5);
    expect(-nose).toBeGreaterThan(0.1);
  });

  it('builds an umbrella of a few dozen triangles', () => {
    const u = buildUmbrella();
    expect(u.triangles).toBeGreaterThan(16);
    expect(u.triangles).toBeLessThan(120);
  });
});

describe('clothing', () => {
  const dress = (kind, w, seed) => {
    const out = new Float32Array(STRIDE);
    const info = createLookInfo();
    makeLook(new Rng(seedFrom('person', seed)), kind, w, out, 0, info);
    return { out, info };
  };
  const summer = { temp: 24, rain: 0, snow: 0, sun: 1, school: false };
  const winter = { temp: -10, rain: 0, snow: 0.3, sun: 0.2, school: true };
  const wet = { temp: 12, rain: 0.7, snow: 0, sun: 0, school: true };

  it('is deterministic for a seed', () => {
    const a = dress(KIND.RESIDENT, summer, 7);
    const b = dress(KIND.RESIDENT, summer, 7);
    expect(Array.from(a.out)).toEqual(Array.from(b.out));
  });

  it('dresses by temperature: light in summer, bulky with hats in frost', () => {
    let bulkS = 0;
    let bulkW = 0;
    let hatsS = 0;
    let hatsW = 0;
    const HATS = FEAT.BEANIE | FEAT.HOOD | FEAT.HEADSCARF | FEAT.CAP;
    const N = 200;
    for (let s = 0; s < N; s++) {
      const a = dress(KIND.RESIDENT, summer, s).out;
      const b = dress(KIND.RESIDENT, winter, s).out;
      bulkS += a[LAYOUT.BULK];
      bulkW += b[LAYOUT.BULK];
      if (a[LAYOUT.FLAGS] & (FEAT.BEANIE | FEAT.HOOD | FEAT.HEADSCARF)) hatsS++;
      if (b[LAYOUT.FLAGS] & HATS) hatsW++;
    }
    expect(bulkS / N).toBeLessThan(0.15);
    expect(bulkW / N).toBeGreaterThan(0.8);
    expect(hatsS).toBe(0);
    expect(hatsW / N).toBeGreaterThan(0.6);
  });

  it('opens umbrellas in rain, never in dry weather, never for police', () => {
    let wetU = 0;
    let dryU = 0;
    let policeU = 0;
    const N = 300;
    for (let s = 0; s < N; s++) {
      const r = dress(KIND.RESIDENT, wet, s).info;
      if (r.umbrella >= 0) {
        wetU++;
        expect(r.arms & 15).toBe(ARM.UMBRELLA);
      }
      if (dress(KIND.RESIDENT, summer, s).info.umbrella >= 0) dryU++;
      if (dress(KIND.POLICE, wet, s).info.umbrella >= 0) policeU++;
    }
    expect(wetU / N).toBeGreaterThan(0.45);
    expect(wetU / N).toBeLessThan(0.8);
    expect(dryU).toBe(0);
    expect(policeU).toBe(0);
  });

  it('varies the stride per person, deterministically, within a natural range', () => {
    const ks = [];
    for (let s = 0; s < 100; s++) ks.push(strideK(s / 100 + 0.0031));
    expect(Math.min(...ks)).toBeGreaterThanOrEqual(0.92);
    expect(Math.max(...ks)).toBeLessThanOrEqual(1.08);
    expect(Math.max(...ks) - Math.min(...ks)).toBeGreaterThan(0.1);
    expect(strideOf(1.75, 1.34, 0.3)).toBe(strideOf(1.75, 1.34, 0.3));
    // a 1.75 m person at 1.34 m/s steps about 1.4 m per cycle (two steps)
    const S = strideOf(1.75, 1.34, 0.5);
    expect(S).toBeGreaterThan(1.2);
    expect(S).toBeLessThan(1.7);
  });

  it('keeps hair under hats and collars under scarves and hoods', () => {
    for (let s = 0; s < 300; s++) {
      for (const w of [summer, winter, wet]) {
        const f = dress(KIND.RESIDENT, w, s).out[LAYOUT.FLAGS];
        if (f & FEAT.HOOD) expect(f & (FEAT.PONYTAIL | FEAT.HAIR_BUN)).toBe(0);
        if (f & (FEAT.BEANIE | FEAT.HEADSCARF)) expect(f & FEAT.HAIR_BUN).toBe(0);
        if (f & (FEAT.SCARF | FEAT.HOOD)) expect(f & FEAT.COLLAR).toBe(0);
      }
    }
  });

  it('ties hair back under the peaked service cap: a low bun or short hair, never loose long hair; an ushanka in winter', () => {
    let women = 0;
    let buns = 0;
    for (let s = 0; s < 400; s++) {
      for (const kind of [KIND.POLICE, KIND.CADET]) {
        for (const w of [summer, wet, winter]) {
          const out = dress(kind, w, s).out;
          const f = out[LAYOUT.FLAGS];
          expect(f & (FEAT.HAIR_LONG | FEAT.PONYTAIL)).toBe(0);
          if (w === winter) {
            // below zero the ushanka, never a summer cap over a padded jacket
            expect(f & FEAT.FURHAT).toBe(FEAT.FURHAT);
            expect(f & FEAT.CAP).toBe(0);
            continue;
          }
          expect(f & FEAT.PEAKED).toBe(FEAT.PEAKED);
          if (out[LAYOUT.FEM] > 0.5) {
            women++;
            expect(f & (FEAT.HAIR_BUN | FEAT.HAIR_SHORT)).not.toBe(0);
            if (f & FEAT.HAIR_BUN) buns++;
          }
        }
      }
    }
    expect(women).toBeGreaterThan(50);
    expect(buns).toBeGreaterThan(women * 0.3);
  });

  it('gives children child proportions and the elderly a stoop; packs colours', () => {
    for (let s = 0; s < 40; s++) {
      const c = dress(KIND.CHILD, summer, s).out;
      expect(c[LAYOUT.H]).toBeLessThan(1.51);
      expect(c[LAYOUT.CHILD]).toBeGreaterThan(0);
      const o = dress(KIND.ELDERLY, winter, s).out;
      expect(o[LAYOUT.OLD]).toBeGreaterThan(0.4);
      const r = dress(KIND.RESIDENT, summer, s);
      expect(r.info.speed).toBeGreaterThan(0.6);
      expect(r.info.speed).toBeLessThan(2);
      const rgb = unpack(r.out[LAYOUT.COL]);
      expect(rgb.length).toBe(3);
      for (const v of rgb) expect(v >= 0 && v <= 1).toBe(true);
    }
  });
});

describe('densities (life.md 6.2)', () => {
  it('reads the table at band centres', () => {
    expect(bandValue(ZONE.N1, 18.5)).toBeCloseTo(110, 5);
    expect(bandValue(ZONE.N1, 15)).toBeCloseTo(90, 5);
    expect(bandValue(ZONE.C, 9)).toBeCloseTo(5, 5);
    expect(bandValue(ZONE.NIGHT, 0.5)).toBeCloseTo(80, 5);
    // interpolates between centres and wraps over midnight
    const v = bandValue(ZONE.N1, 17);
    expect(v).toBeGreaterThan(90);
    expect(v).toBeLessThan(110);
    expect(bandValue(ZONE.N1, 3)).toBeGreaterThan(3);
    expect(bandValue(ZONE.N1, 3)).toBeLessThan(30);
  });

  it('knows the calendar', () => {
    expect(monthOf(1)).toEqual({ month: 0, day: 1 });
    expect(monthOf(172).month).toBe(5);
    expect(monthOf(350).month).toBe(11);
    expect(weekdayOf(1)).toBe(3); // Thursday
    expect(weekdayOf(5)).toBe(0); // Monday 5 January 2026
    expect(whiteNights(172)).toBe(true);
    expect(whiteNights(250)).toBe(false);
    expect(deepWinter(350)).toBe(true);
    expect(deepWinter(172)).toBe(false);
  });

  it('makes Nevsky at rush hour at least twenty times busier than a yard, and nights quiet', () => {
    const d = new Demand();
    d.setClock({ hour: 18, dayOfYear: 170 }); // a Friday in June
    expect(d.density(ZONE.N1)).toBeGreaterThan(80);
    expect(d.density(ZONE.N1) / d.density(ZONE.D)).toBeGreaterThan(20);
    expect(d.density(ZONE.N1)).toBeGreaterThan(d.density(ZONE.B));
    expect(d.density(ZONE.B)).toBeGreaterThan(d.density(ZONE.C));
    const n = new Demand();
    n.setClock({ hour: 4, dayOfYear: 330 });
    expect(n.density(ZONE.N1)).toBeLessThan(d.density(ZONE.N1) / 15);
  });

  it('thins tourists in winter and with bad weather', () => {
    const june = new Demand();
    june.setClock({ hour: 15, dayOfYear: 175 });
    const dec = new Demand();
    dec.setClock({ hour: 15, dayOfYear: 343 });
    expect(dec.tourists[ZONE.N1]).toBeLessThan(june.tourists[ZONE.N1]);
    expect(dec.density(ZONE.N1)).toBeLessThan(june.density(ZONE.N1));
    const rain = new Demand();
    rain.setClock({ hour: 15, dayOfYear: 175, weather: { residents: 0.8, tourists: 0.5, sitting: 0.2 } });
    expect(rain.density(ZONE.N1)).toBeLessThan(june.density(ZONE.N1));
    expect(rain.sitting).toBe(0.2);
  });

  it('mixes people by zone with shares summing to one', () => {
    const d = new Demand();
    d.setClock({ hour: 14, dayOfYear: 190 });
    const out = new Float32Array(13);
    for (const z of [ZONE.N1, ZONE.C, ZONE.D, ZONE.NEVA, ZONE.GARDEN, ZONE.SQUARE]) {
      d.shares(z, out);
      let sum = 0;
      for (const v of out) {
        expect(v).toBeGreaterThanOrEqual(0);
        sum += v;
      }
      expect(sum).toBeCloseTo(1, 5);
    }
    d.shares(ZONE.N1, out);
    const centreTourists = out[KIND.TOURIST];
    d.shares(ZONE.C, out);
    expect(out[KIND.TOURIST]).toBeLessThan(centreTourists / 2);
    // cumulative group weights rise monotonically
    d.mix(ZONE.N1, out);
    for (let i = 1; i < out.length; i++) expect(out[i]).toBeGreaterThanOrEqual(out[i - 1]);
    expect(GROUP_MEAN.length).toBe(13);
    expect(GROUP_MEAN[KIND.GUIDE]).toBeGreaterThan(5);
  });

  it('assigns street zones by name, class and stretch', () => {
    expect(streetZone('primary', 'Невский проспект', 4, 500, -200)).toBe(ZONE.N1);
    expect(streetZone('primary', 'Невский проспект', 4, 2000, -900)).toBe(ZONE.N2);
    expect(streetZone('primary', 'Невский проспект', 4, 3000, -1500)).toBe(ZONE.N3);
    expect(streetZone('pedestrian', 'Малая Садовая улица', 0, 1200, -300)).toBe(ZONE.P);
    expect(streetZone('residential', 'улица Рубинштейна', 2, 1900, -700)).toBe(ZONE.NIGHT);
    expect(streetZone('secondary', 'Литейный проспект', 4, 2300, 0)).toBe(ZONE.B);
    expect(streetZone('residential', 'Some street', 2, 0, 0)).toBe(ZONE.C);
    expect(streetZone('service', '', 1, 0, 0)).toBe(ZONE.D);
    expect(streetZone('tertiary', 'набережная реки Мойки', 2, 0, 0)).toBe(ZONE.EMB);
    expect(sideFactor(ZONE.N1, 1)).toBeGreaterThan(sideFactor(ZONE.N1, 0));
    expect(sideFactor(ZONE.C, 1)).toBe(1);
    expect(metroFactor(30)).toBe(2.5);
    expect(metroFactor(200)).toBe(1);
    expect(metroFactor(115)).toBeGreaterThan(1);
    expect(metroFactor(115)).toBeLessThan(2.5);
  });
});

describe('places of a tile', () => {
  // tile (2, 3): world x = 500 + qx / 100, z = -(750 + qy / 100)
  const data = {
    props: [
      { k: 'bench', x: 1000, y: 2000, d: 90 },
      { k: 'stop', x: 3000, y: 2000, d: 180, sh: 1, n: 'Казанский собор' },
      { k: 'subway', x: 5000, y: 5000, n: 'Невский проспект' },
      { k: 'memorial', x: 100, y: 100, t: 'plaque' },
      { k: 'memorial', x: 200, y: 200, t: 'statue' },
    ],
    pois: [{ k: 'shop:books', x: 1500, y: 1500, n: 'Дом книги' }, { k: 'amenity:bank', x: 1, y: 1 }],
    buildings: [
      {
        // a 20 x 10 m block, outer ring counter-clockwise in e, n
        p: [[0, 0, 2000, 0, 2000, 1000, 0, 1000]],
        // a door in the middle of the south wall, a shop door on the east wall
        en: [
          [1000, 0, 'main'],
          [2000, 500, 'shop'],
          [500, 1000, 'emergency'],
        ],
        // an arch on the north wall (edge 2 runs from (2000,1000) to (0,1000)), 8..12 m along it
        ao: [[0, 2, 800, 1200, 400]],
      },
    ],
    areas: [{ k: 'garden', p: [[0, 0, 5000, 0, 5000, 5000, 0, 5000]] }, { k: 'parking', p: [[0, 0, 10, 0, 10, 10]] }],
  };
  const P = readTilePlaces(data, 2, 3);

  it('reads benches, stops, metro and sights in world coordinates', () => {
    expect(Array.from(P.items[PLACE.BENCH])).toEqual([510, -770, 90, 0]);
    expect(Array.from(P.items[PLACE.STOP])).toEqual([530, -770, 180, 1]);
    expect(P.names[PLACE.STOP]).toEqual(['Казанский собор']);
    expect(P.items[PLACE.SUBWAY].length).toBe(4);
    expect(P.names[PLACE.SUBWAY]).toEqual(['Невский проспект']);
    // plaques are not sights
    expect(P.items[PLACE.SIGHT].length).toBe(4);
    expect(P.items[PLACE.SHOP].length).toBe(4);
  });

  it('turns doors outward and finds arch mouths', () => {
    const d = P.items[PLACE.DOOR];
    expect(d.length).toBe(4);
    expect(d[0]).toBeCloseTo(510);
    expect(d[1]).toBeCloseTo(-750);
    // south wall: outward is south = +z in the world
    expect(d[2]).toBeCloseTo(0);
    expect(d[3]).toBeCloseTo(1);
    const s = P.items[PLACE.SHOPDOOR];
    expect(s.length).toBe(4);
    // east wall: outward is +x
    expect(s[2]).toBeCloseTo(1);
    expect(s[3]).toBeCloseTo(0);
    const a = P.items[PLACE.ARCH];
    expect(a.length).toBe(4);
    // 10 m along the north edge from its start at e = 20 m going west: e = 10 m, n = 10 m
    expect(a[0]).toBeCloseTo(510);
    expect(a[1]).toBeCloseTo(-760);
  });

  it('keeps gardens as parks and skips other areas', () => {
    expect(P.parks.length).toBe(1);
    expect(P.parks[0].k).toBe('garden');
    expect(P.parks[0].minX).toBeCloseTo(500);
    expect(P.parks[0].maxX).toBeCloseTo(550);
    expect(P.parks[0].minZ).toBeCloseTo(-800);
    expect(P.parks[0].maxZ).toBeCloseTo(-750);
  });

  it('survives an empty or malformed tile', () => {
    const e = readTilePlaces({}, 0, 0);
    expect(e.items.every((l) => l.length === 0)).toBe(true);
    const m = readTilePlaces({ props: [null, { k: 'bench' }], buildings: [{ p: [[0, 0]] }, null], areas: [null] }, 0, 0);
    expect(m.items.every((l) => l.length === 0)).toBe(true);
  });
});
