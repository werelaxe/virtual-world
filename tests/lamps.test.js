import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { MeshStandardMaterial, MeshLambertMaterial, MeshBasicMaterial, ShaderLib } from 'three';
import { buildModels, packModels, sizeClasses } from '../src/world/lamps/geometry.js';
import { TYPES, TYPE, TYPE_COUNT, MAT, emits, headWorld, LAMP_STRIDE, LIGHT_STRIDE, SPAN_STRIDE, RAYS, FLAG, LIGHT, LIGHT_RGB, LIGHT_SURFACE_RGB } from '../src/world/lamps/catalog.js';
import { SQUARE_LIGHTS } from '../src/cities/spb/lamps.js';
import { placeTile, historicPost, castRays, buildingEdges, wayTier, borderEdges, clipRays, BORDER_REACH, POST_STRIDE } from '../src/world/lamps/place.js';
import { writeLampMatrix } from '../src/world/lamps/batch.js';
import { LampLight, MAX_SPOTS, lampIrradiance, bodyLight, highLight, HIGH_LIGHT, LAMP_CAP, LAMP_PROFILE, POINT_LIFT, POINT_GAIN, beamLight } from '../src/world/lamps/light.js';
import { facadeZones } from '../src/world/facade/zones.js';
import { cityGardens } from '../src/world/vegetation/gardens.js';
import { WIRE } from '../src/world/wires/kinds.js';

const ROOT = new URL('..', import.meta.url).pathname;

function finite(a) {
  for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) return false;
  return true;
}

describe('lamps: catalogue geometry', () => {
  const near = buildModels(true);
  const mid = buildModels(false);

  it('has every type at both levels, finite, with unit normals', () => {
    expect(near.length).toBe(TYPE_COUNT);
    expect(mid.length).toBe(TYPE_COUNT);
    for (const set of [near, mid]) {
      for (const m of set) {
        expect(m.pos.length).toBe(m.code.length * 3);
        expect(m.nrm.length).toBe(m.pos.length);
        expect(m.code.length).toBe(m.tris * 3);
        expect(finite(m.pos)).toBe(true);
        expect(finite(m.nrm)).toBe(true);
        for (let v = 0; v < m.code.length; v++) {
          const l = Math.hypot(m.nrm[v * 3], m.nrm[v * 3 + 1], m.nrm[v * 3 + 2]);
          expect(Math.abs(l - 1)).toBeLessThan(1e-3);
        }
      }
    }
  });

  it('keeps to the triangle budgets of the two levels', () => {
    for (const m of near) expect(m.tris).toBeLessThanOrEqual(1600);
    for (const m of mid) expect(m.tris).toBeLessThanOrEqual(130);
    // the detailed level really is more detailed
    for (let t = 0; t < TYPE_COUNT; t++) expect(near[t].tris).toBeGreaterThanOrEqual(mid[t].tris);
  });

  it('puts glowing glass at every head of the catalogue and stays within the stated height', () => {
    for (const set of [near, mid]) {
      set.forEach((m, t) => {
        const T = TYPES[t];
        for (const h of T.heads) {
          let best = Infinity;
          for (let v = 0; v < m.code.length; v++) {
            if (!emits(m.code[v])) continue;
            best = Math.min(best, Math.hypot(m.pos[v * 3] - h[0], m.pos[v * 3 + 1] - h[1], m.pos[v * 3 + 2] - h[2]));
          }
          expect(best).toBeLessThan(0.5);
        }
        let ymax = -Infinity;
        for (let v = 0; v < m.code.length; v++) ymax = Math.max(ymax, m.pos[v * 3 + 1]);
        expect(ymax).toBeLessThanOrEqual(T.height + 0.05);
        // a type without heads has no glass
        if (!T.heads.length) for (let v = 0; v < m.code.length; v++) expect(emits(m.code[v])).toBe(false);
      });
    }
  });

  it('packs both levels into textures with padding that draws nothing', () => {
    const p = packModels(near, 512);
    expect(p.types).toBe(TYPE_COUNT);
    expect(p.pos.length).toBe(p.width * p.rows * p.types * 4);
    expect(p.verts % 3).toBe(0);
    expect(p.verts).toBeLessThanOrEqual(p.width * p.rows);
    // last texel of the smallest type is padding at the origin
    const t = TYPE.FLOOD;
    const last = (t * p.rows * p.width + p.rows * p.width - 1) * 4;
    expect(p.pos[last + 3]).toBe(MAT.NONE);
    expect(p.pos[last]).toBe(0);
    // first vertex of the Nevsky post matches the model
    const o = TYPE.NEVSKY * p.rows * p.width * 4;
    expect(p.pos[o]).toBeCloseTo(near[TYPE.NEVSKY].pos[0], 5);
    expect(p.pos[o + 3]).toBe(near[TYPE.NEVSKY].code[0]);
  });

  it('groups the types in size classes that each fit their largest model', () => {
    const tris = near.map((m) => m.tris);
    const { classOf, verts } = sizeClasses(tris, [200, 600]);
    expect(verts.length).toBe(3);
    tris.forEach((n, t) => {
      expect(verts[classOf[t]]).toBeGreaterThanOrEqual(n * 3);
      if (classOf[t] === 0) expect(n).toBeLessThanOrEqual(200);
      if (classOf[t] === 1) expect(n).toBeGreaterThan(200);
    });
    // the wall flood does not pay for the Nevsky post
    expect(classOf[TYPE.FLOOD]).not.toBe(classOf[TYPE.NEVSKY]);
    expect(sizeClasses([10, 50], [100]).verts).toEqual([150, 0]);
  });
});

describe('lamps: orientation', () => {
  it('turns a head the same way in the catalogue and in the instance matrix', () => {
    const m = new Float32Array(16);
    for (const yaw of [0, 0.7, Math.PI / 2, 2.4, Math.PI, 4.1, 5.9]) {
      writeLampMatrix(m, 0, 10, 0.15, -20, yaw);
      // proper rotation (no mirror)
      const det =
        m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]);
      expect(det).toBeCloseTo(1, 6);
      for (const t of [TYPE.NEVSKY, TYPE.CROOK, TYPE.WALL, TYPE.POLE]) {
        for (let h = 0; h < TYPES[t].heads.length; h++) {
          const p = TYPES[t].heads[h];
          const w = headWorld(t, h, 10, 0.15, -20, yaw);
          const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12];
          const y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13];
          const z = m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14];
          expect(x).toBeCloseTo(w[0], 5);
          expect(y).toBeCloseTo(w[1], 5);
          expect(z).toBeCloseTo(w[2], 5);
        }
      }
    }
  });

  it('reaches a head out towards the compass bearing of the lamp', () => {
    // yaw = bearing: 90° is east (+x), 0° is north (-z)
    const e = headWorld(TYPE.CROOK, 0, 0, 0, 0, Math.PI / 2);
    expect(e[0]).toBeGreaterThan(1);
    expect(Math.abs(e[2])).toBeLessThan(1e-6);
    const n = headWorld(TYPE.CROOK, 0, 0, 0, 0, 0);
    expect(n[2]).toBeLessThan(-1);
  });
});

/* ------------------------------------------------------------------------------------ a synthetic tile */

/** A street running east along plan y = 100 with a pavement either side and a row of houses behind each. */
function streetTile(o = {}) {
  const name = o.name || 'Невский проспект';
  const cm = (a) => a.map((v) => Math.round(v * 100));
  const tile = {
    i: o.i ?? 2,
    j: o.j ?? -2,
    ways: [{ id: 1, k: o.k || 'primary', n: name, w: o.w ?? 24, pl: cm([0, 100, 250, 100]) }],
    land: [cm([0, 70, 250, 70, 250, 86, 0, 86]), cm([0, 114, 250, 114, 250, 130, 0, 130])],
    buildings: [
      { id: 11, p: [cm([10, 40, 240, 40, 240, 80, 10, 80])], h: 22 },
      { id: 12, p: [cm([10, 120, 240, 120, 240, 160, 10, 160])], h: 22 },
    ],
    bridges: o.bridges || [],
    props: o.props || [],
  };
  return tile;
}

describe('lamps: placement', () => {
  it('chooses the type by street tier and place', () => {
    const tile = streetTile({
      props: [
        { k: 'lamp', x: 5000, y: 8500, d: 0, t: 'street' },
        { k: 'lamp', x: 12000, y: 11500, d: 180, t: 'street' },
        { k: 'lamp', x: 20000, y: 8500, d: 0, t: 'park' },
      ],
    });
    const out = placeTile(tile, null, { tileSize: 250 });
    const types = [];
    for (let o = 0; o < out.lamps.length; o += LAMP_STRIDE) types.push(out.lamps[o + 4]);
    expect(types.filter((t) => t === TYPE.NEVSKY).length).toBe(2);
    expect(types.some((t) => t === TYPE.PARK || t === TYPE.GLOBE)).toBe(true);
    // a lamp record: world position at the prop, pavement height, compass yaw
    expect(out.lamps[0]).toBeCloseTo(2 * 250 + 50, 3);
    expect(out.lamps[2]).toBeCloseTo(-(-2 * 250) - 85, 3);
    expect(out.lamps[1]).toBeCloseTo(0.15, 3);
    expect(out.lamps[3]).toBeCloseTo(0, 5);
    // one light per lit lamp, at its heads
    expect(out.lights.length / LIGHT_STRIDE).toBe(types.length);
    expect(out.rays.length).toBe((out.lights.length / LIGHT_STRIDE) * RAYS);
    expect(finite(out.lamps) && finite(out.lights)).toBe(true);
    // the posts the baskets hang on: prop spot and post position, the same where nothing moved
    expect(out.posts.length).toBe(3 * POST_STRIDE);
    for (let k = 0; k < out.posts.length; k += POST_STRIDE) {
      expect(out.posts[k + 2]).toBe(out.posts[k]);
      expect(out.posts[k + 3]).toBe(out.posts[k + 1]);
    }
  });

  it('gives a quieter street masts or poles, and the Field of Mars its torchères', () => {
    const plain = streetTile({ name: 'Какая-то улица', k: 'secondary', w: 18, props: [{ k: 'lamp', x: 5000, y: 8500, d: 0, t: 'street' }] });
    const a = placeTile(plain, null, { tileSize: 250 });
    expect([TYPE.MAST, TYPE.MAST2, TYPE.POLE, TYPE.CONCRETE]).toContain(a.lamps[4]);
    // Field of Mars: planar (894, 520) lies in tile (3, 2) at plan (144, 20)
    const g = cityGardens('spb').gardens.map((x) => ({ id: x.id, ring: x.ring }));
    const field = { i: 3, j: 2, ways: [], land: [], buildings: [], props: [{ k: 'lamp', x: 14400, y: 2000, d: 0, t: 'park' }] };
    const b = placeTile(field, null, { tileSize: 250, gardens: g });
    expect(b.lamps[4]).toBe(TYPE.TORCH);
  });

  it('keeps the historic posts of the photographs where the street alone would give masts', () => {
    // the forecourt of the Mariinsky Palace: twin posts with their arms along the front, whatever way the prop faces
    const prop = (e, n, i, j) => ({ k: 'lamp', x: Math.round((e - i * 250) * 100), y: Math.round((n - j * 250) * 100), d: 334.7, t: 'street' });
    const a = placeTile({ i: -2, j: -4, ways: [], land: [], buildings: [], props: [prop(-378, -867.3, -2, -4), prop(-300, -800, -2, -4)] }, null, { tileSize: 250 });
    expect(a.lamps[4]).toBe(TYPE.NEVSKY);
    expect((a.lamps[3] * 180) / Math.PI).toBeCloseTo(65.4, 1);
    expect(a.lamps[LAMP_STRIDE + 4]).not.toBe(TYPE.NEVSKY); // across the Moika
    // crook posts on the embankment before the Nakhimov School, and only on that street
    expect(historicPost(1159, 1846, 'петроградская набережная').type).toBe(TYPE.CROOK);
    expect(historicPost(1159, 1846, 'пеньковая улица')).toBe(null);
    expect(historicPost(1159, 2200, 'петроградская набережная')).toBe(null);
  });

  it('puts no lamp on a bridge deck (the bridges draw their own)', () => {
    const cm = (a) => a.map((v) => Math.round(v * 100));
    const tile = streetTile({ bridges: [{ p: [cm([40, 60, 60, 60, 60, 140, 40, 140])] }], props: [{ k: 'lamp', x: 5000, y: 8500, d: 0, t: 'street' }] });
    const out = placeTile(tile, null, { tileSize: 250 });
    expect(out.lamps.length).toBe(0);
    expect(out.stats.bridge).toBe(1);
  });

  it('switches a whole street at once, one lamp in forty dead', () => {
    const props = [];
    for (let k = 0; k < 40; k++) props.push({ k: 'lamp', x: 1000 + k * 500, y: 8500, d: 0, t: 'street' });
    const out = placeTile(streetTile({ props }), null, { tileSize: 250 });
    const on = new Set();
    let dead = 0;
    for (let o = 0; o < out.lamps.length; o += LAMP_STRIDE) {
      on.add(out.lamps[o + 6]);
      if (Math.floor(out.lamps[o + 7]) & FLAG.DEAD) dead++;
      expect(out.lamps[o + 6]).toBeGreaterThan(0.03);
      expect(out.lamps[o + 6]).toBeLessThan(0.6);
    }
    expect(on.size).toBe(1);
    expect(dead).toBeLessThanOrEqual(4);
    // deterministic
    const again = placeTile(streetTile({ props }), null, { tileSize: 250 });
    expect(Array.from(again.lamps)).toEqual(Array.from(out.lamps));
  });
});

describe('lamps: light rays', () => {
  it('stops a pool at the first wall: the courtyard behind the house stays dark', () => {
    const tile = streetTile();
    const E = buildingEdges(tile, () => false);
    const out = new Uint8Array(RAYS);
    const scratch = { list: [], stamp: new Uint32Array(E.n), mark: 0 };
    // a lamp on the south pavement (plan y = 84), 4 m in front of the southern houses (y <= 80)
    castRays(E, 100, 84, 25, out, 0, scratch);
    // ray 16 points south (bearing 180°): the wall 4 m away
    expect(out[RAYS / 2] / 255).toBeCloseTo(4 / 25, 1);
    // ray 0 points north: across the street to the far houses at y = 120, 36 m: free to the full radius
    expect(out[0]).toBe(255);
    // east and west along the street: free
    expect(out[RAYS / 4]).toBe(255);
    expect(out[(3 * RAYS) / 4]).toBe(255);
  });

  it('stops a pool at a house of the next tile too', () => {
    // tile (2, -2): a light 5 m west of its east border; the house beyond the border belongs to tile (3, -2)
    const T = 250;
    const lights = new Float32Array(LIGHT_STRIDE);
    lights.set([2 * T + 245, 8.6, 2 * T - 100, 25, 200, 0, 0.1, 0]);
    const rays = new Uint8Array(RAYS).fill(255);
    const cm = (a) => a.map((v) => Math.round(v * 100));
    const next = { buildings: [{ id: 5, p: [cm([5, 80, 60, 80, 60, 120, 5, 120])], h: 20 }] };
    const E = buildingEdges(next, () => false);
    const border = borderEdges(E, T, 3 * T, 2 * T);
    expect(border.e.length / 4).toBe(3); // the edges that come within reach of the border, not the far east wall
    const n = clipRays(lights, rays, border);
    expect(n).toBeGreaterThan(0);
    // ray 8 points east: the house wall 10 m away
    expect((rays[RAYS / 4] / 255) * 25).toBeCloseTo(10, 0);
    // west and north stay free, and a second pass changes nothing
    expect(rays[(3 * RAYS) / 4]).toBe(255);
    expect(rays[0]).toBe(255);
    expect(clipRays(lights, rays, border)).toBe(0);
    // a house in the middle of a tile is no neighbour's business
    const mid = buildingEdges({ buildings: [{ id: 6, p: [cm([100, 100, 140, 100, 140, 140, 100, 140])], h: 20 }] }, () => false);
    expect(borderEdges(mid, T, 0, 0).e.length).toBe(0);
    expect(BORDER_REACH).toBeGreaterThanOrEqual(Math.max(...TYPES.map((t) => t.light.R)));
  });
});

describe('lamps: light distribution', () => {
  // height of the light above the pavement and the intensity of the whole post
  const post = (t) => ({ H: TYPES[t].heads[0][1], I: TYPES[t].light.I * TYPES[t].heads.length });

  it('makes a pool of about 1.7 under every street post', () => {
    for (const t of [TYPE.NEVSKY, TYPE.CROOK, TYPE.MAST, TYPE.MAST2, TYPE.POLE, TYPE.CONCRETE]) {
      const { H, I } = post(t);
      const peak = lampIrradiance(I, 0, H);
      expect(peak).toBeGreaterThan(1.4);
      expect(peak).toBeLessThan(2.0);
    }
    for (const t of [TYPE.PARK, TYPE.GLOBE, TYPE.TORCH]) {
      const { H, I } = post(t);
      expect(lampIrradiance(I, 0, H)).toBeGreaterThan(1.0);
      expect(lampIrradiance(I, 0, H)).toBeLessThan(2.0);
    }
  });

  it('draws a light hung high as a lower one near its foot, with the same light on the ground', () => {
    const H = HIGH_LIGHT;
    for (const Y of [20, 45]) {
      for (const r of [0, 1, 5, 9, 14, 20, 30, 80]) {
        const l = highLight(100, r, Y);
        expect(l.y).toBeGreaterThanOrEqual(H.y);
        expect(l.y).toBeLessThanOrEqual(Y);
        if (r <= H.r1) expect(l.y).toBe(H.y);
        if (r >= H.r2) expect(l).toEqual({ I: 100, y: Y });
        // small intensities: under the soft cap the two are the same number
        expect(lampIrradiance(l.I * 0.01, r, l.y)).toBeCloseTo(lampIrradiance(1, r, Y), 5);
      }
    }
    // the posts of the streets are lower: nothing changes for them
    expect(highLight(200, 3, 8.6)).toEqual({ I: 200, y: 8.6 });
  });

  it('lights the middle of St Isaac\'s Square, where the map has no lamp', () => {
    const T = 250;
    const { h, I } = SQUARE_LIGHTS[0];
    expect(lampIrradiance(I, 0, h)).toBeLessThan(0.5 * 1.8); // well under what is under a post
    for (const [i, j] of [[-2, -4], [0, 0], [3, 3]]) {
      const out = placeTile({ i, j, ways: [], land: [], buildings: [], props: [] }, null, { tileSize: T });
      const here = SQUARE_LIGHTS.filter((l) => Math.floor(l.e / T) === i && Math.floor(l.n / T) === j);
      expect(out.lights.length / LIGHT_STRIDE).toBe(here.length);
    }
    expect(SQUARE_LIGHTS.slice(0, 5).every((l) => Math.floor(l.e / T) === -2 && Math.floor(l.n / T) === -4)).toBe(true);
    // a walker on the deck of the Blue Bridge and on the roadway north of it stands in light
    for (const [e, n] of [[-385, -826], [-396, -780], [-420, -845], [-375, -812]]) {
      const sum = SQUARE_LIGHTS.reduce((t, l) => {
        const r = Math.hypot(l.e - e, l.n - n);
        return r < l.R ? t + lampIrradiance(l.I, r, l.h) * (1 - (r / l.R) ** 2) ** 2 : t;
      }, 0);
      expect(sum).toBeGreaterThan(0.4);
    }
  });

  it('lights the setts of Palace Square dimly and evenly, with no pools', () => {
    const ground = (e, n) => SQUARE_LIGHTS.reduce((t, l) => {
      const r = Math.hypot(l.e - e, l.n - n);
      return r < l.R ? t + (lampIrradiance(l.I, r, l.h) * (1 - (r / l.R) ** 2) ** 2 * l.h) / Math.hypot(r, l.h) : t;
    }, 0);
    const at = [];
    for (let e = -80; e <= 80; e += 20) for (let n = -60; n <= 40; n += 10) at.push(ground(e, n));
    expect(Math.min(...at)).toBeGreaterThan(0.07);
    expect(Math.max(...at)).toBeLessThan(0.45);
    expect(Math.max(...at) / Math.min(...at)).toBeLessThan(4.5);
  });

  it('lights what stands upright from the side the lamps are on, and from all round between two rows', () => {
    const n = { front: [1, 0, 0], back: [-1, 0, 0], across: [0, 0, 1], up: [0, 1, 0], down: [0, -1, 0] };
    const lit = (E, at) => Object.fromEntries(Object.entries(n).map(([k, v]) => [k, bodyLight(E, at, 1.25, v)]));
    // one lamp, 8 m to one side: a lit and a shaded side, the shaded one not black
    const one = lit(1, { mx: 8, mz: 0, r2: 64, y: 8.4 });
    expect(one.front).toBeGreaterThan(5 * one.back);
    expect(one.back).toBeGreaterThan(0.04);
    // lamps on both sides of the street: the mean direction points straight up, the coat is lit all the same
    const two = lit(1, { mx: 0, mz: 0, r2: 144, y: 8.4 });
    expect(two.front).toBeCloseTo(two.back, 6);
    expect(two.front).toBeGreaterThan(0.2);
    expect(two.up).toBeCloseTo(7.15 / Math.hypot(12, 7.15), 2); // what looks up gets what the ground gets
    // a floodlit wall 5 m off lights the side that faces it more than the ground before it
    const wall = lit(1, { mx: 5, mz: 0, r2: 25, y: 12 });
    expect(wall.front).toBeGreaterThan(wall.up);
    // nothing broken straight under a lamp, above it, or with no direction at all
    for (const at of [{ mx: 0, mz: 0, r2: 0, y: 8 }, { mx: 0, mz: 0, r2: 0, y: 1.25 }, { mx: 3, mz: 1, r2: 10, y: 0 }]) {
      for (const v of Object.values(lit(1, at))) expect(Number.isFinite(v) && v >= 0).toBe(true);
    }
  });

  it('leaves darker gaps between the posts of Nevsky', () => {
    const { H, I } = post(TYPE.NEVSKY);
    const peak = lampIrradiance(I, 0, H);
    // posts 32 m apart along the kerb: the ground half way gets light from both at 16 m
    const d = Math.hypot(16, H);
    const gap = 2 * lampIrradiance(I, 16, H) * (H / d);
    expect(gap).toBeLessThan(0.3 * peak);
    // but not black: photographs show the ground between two posts about half as light as a pool, a fifth of the light
    expect(gap).toBeGreaterThan(0.15 * peak);
  });

  it('lights the carriageway of a wide avenue from its tall masts, with darker gaps between them', () => {
    // street.md 6.2-6.4: 15-30 m of asphalt lit from masts 30-40 m apart
    const ground = (I, r, H) => lampIrradiance(I, r, H) * (H / Math.hypot(r, H));
    for (const t of [TYPE.MAST, TYPE.MAST2, TYPE.POLE, TYPE.CONCRETE]) {
      const { H, I } = post(t);
      const peak = lampIrradiance(I, 0, H);
      // the pool reaches the middle of the road: more than a quarter of the peak 12 m out
      expect(ground(I, 12, H)).toBeGreaterThan(0.27 * peak);
      // half way between masts 35 m apart it is clearly darker than under them
      expect(2 * ground(I, 17.5, H)).toBeLessThan(0.45 * peak);
      expect(2 * ground(I, 17.5, H)).toBeGreaterThan(0.17 * peak);
      // and stronger than the 8.5 m posts of Nevsky, which light a sidewalk and a narrower roadway
      expect(I).toBeGreaterThan(post(TYPE.NEVSKY).I);
    }
  });

  it('lights a facade on its ground and first floor and fades above the lamp', () => {
    for (const t of [TYPE.NEVSKY, TYPE.CROOK, TYPE.MAST, TYPE.CONCRETE]) {
      const { H, I } = post(t);
      const peak = lampIrradiance(I, 0, H);
      for (let r = 1.5; r <= 12; r += 0.5) {
        // the pavement at the foot of the wall (horizontal) and the wall facing the post at height y
        const foot = lampIrradiance(I, r, H) * (H / Math.hypot(r, H));
        const wall = (y) => lampIrradiance(I, r, H - y) * (r / Math.hypot(r, H - y));
        for (let y = 0.5; y <= 20; y += 0.5) {
          // nothing on the wall outshines the pool under the post by more than a little (a wall 2 m from a globe)
          expect(wall(y)).toBeLessThanOrEqual(1.4 * peak);
          // the top floor at most a fifth of the pavement in front of it (or of a weak fifth of the pool far out)
          if (y >= 17) expect(wall(y)).toBeLessThan(0.2 * Math.max(foot, 0.2 * peak));
        }
      }
      // a facade 6-9 m from the heads (behind the pavement of a narrow street) has its ground floor lit: at least
      // about a third of the pool, and the floor above the heads not more than a third of its ground floor
      for (const r of [6, 7.5, 9]) {
        const wall = (y) => lampIrradiance(I, r, H - y) * (r / Math.hypot(r, H - y));
        expect(Math.min(wall(1), wall(2), wall(3), wall(4))).toBeGreaterThan(0.3 * peak);
        expect(wall(H + 4)).toBeLessThan(0.34 * wall(1.5));
      }
    }
    // a wall bracket lights the pavement about as much as its own wall, no burnt patch round it
    const wb = TYPES[TYPE.WALL];
    const h = 7.25 + wb.heads[0][1] - 0.15;
    const own = (y) => lampIrradiance(wb.light.I, 1.42, h - y) * (1.42 / Math.hypot(1.42, h - y));
    for (let y = 0.5; y <= 20; y += 0.5) expect(own(y)).toBeLessThan(1.4 * lampIrradiance(wb.light.I, 0, h));
  });

  it('caps the light next to a source and keeps the shop windows pool', () => {
    expect(lampIrradiance(1e6, 0, 0.3)).toBeLessThanOrEqual(LAMP_CAP + 1e-9);
    expect(lampIrradiance(1e6, 0.5, -0.5)).toBeLessThanOrEqual(LAMP_CAP + 1e-9);
    expect(Number.isFinite(lampIrradiance(0, 0, 0))).toBe(true);
    expect(LAMP_PROFILE.side).toBeLessThan(0.15);
    // a lit shop window (signage SPILL: I 5, 0.9 m in front of the glass at about 0.8 m): about 1 at its foot
    const foot = lampIrradiance(5 * POINT_GAIN, 0.9, 0.8 + POINT_LIFT);
    expect(foot).toBeGreaterThan(0.6);
    expect(foot).toBeLessThan(1.6);
    expect(lampIrradiance(5 * POINT_GAIN, 3, 0.8 + POINT_LIFT)).toBeLessThan(foot);
  });
});

/* ---------------------------------------------------------------------------------------- real tiles */

const CHUNKS = `${ROOT}public/data/spb/chunks`;
const MANIFEST = `${ROOT}public/data/spb/manifest.json`;
const hasData = existsSync(MANIFEST) && existsSync(`${CHUNKS}/0_-1.vwz`);

describe.runIf(hasData)('lamps: real tiles', () => {
  let manifest;
  const cache = new Map();
  const tileOf = (key) => {
    const [i, j] = key.split('_').map(Number);
    const ck = `${Math.floor(i / 4)}_${Math.floor(j / 4)}`;
    if (!cache.has(ck)) cache.set(ck, JSON.parse(gunzipSync(readFileSync(`${CHUNKS}/${ck}.vwz`))));
    const t = cache.get(ck).tiles[key];
    t.i = i;
    t.j = j;
    return t;
  };
  const place = (key) => {
    const t = tileOf(key);
    return placeTile(t, facadeZones(t, manifest.style), { tileSize: manifest.tileSize || 250, gardens: cityGardens('spb').gardens });
  };
  beforeAll(() => {
    manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));
  });

  it('lights Nevsky by the Kazan Cathedral with its twin posts in opposite pairs', () => {
    const out = place('2_-2');
    expect(finite(out.lamps) && finite(out.lights) && finite(out.spans)).toBe(true);
    let nevsky = 0;
    let north = 0;
    let south = 0;
    for (let o = 0; o < out.lamps.length; o += LAMP_STRIDE) {
      if (out.lamps[o + 4] !== TYPE.NEVSKY) continue;
      nevsky++;
      // the yaw points at the roadway: north-side posts face south and the other way round
      if (Math.cos(out.lamps[o + 3]) < 0) north++;
      else south++;
    }
    expect(nevsky).toBeGreaterThanOrEqual(8);
    expect(north).toBeGreaterThanOrEqual(3);
    expect(south).toBeGreaterThanOrEqual(3);
    expect(out.stats.floods).toBeLessThanOrEqual(48);
    // opposite pairs (street.md 6.3 L1), not the staggered rows of the data: count the south-kerb posts that have
    // a north-kerb post straight across the avenue (within 1 m along it)
    for (const key of ['2_-2', '3_-2']) {
      const o2 = key === '2_-2' ? out : place(key);
      const L = o2.lamps;
      const posts = [];
      for (let o = 0; o < L.length; o += LAMP_STRIDE) if (L[o + 4] === TYPE.NEVSKY) posts.push({ x: L[o], z: L[o + 2], yaw: L[o + 3] });
      let pairs = 0;
      for (const s of posts) {
        if (Math.cos(s.yaw) < 0) continue;
        const tx = Math.cos(s.yaw);
        const tz = Math.sin(s.yaw); // world tangent of the kerb: plan (cos, -sin) -> world (cos, sin)
        for (const n of posts) {
          if (Math.cos(n.yaw) >= 0) continue;
          const along = (n.x - s.x) * tx + (n.z - s.z) * tz;
          const dist = Math.hypot(n.x - s.x, n.z - s.z);
          if (Math.abs(along) < 1 && dist > 12 && dist < 70) pairs++;
        }
      }
      expect(pairs).toBeGreaterThanOrEqual(2);
      expect(o2.stats.aligned).toBeGreaterThanOrEqual(2);
      // a post that walked to face its partner reports where it stands now, so its flower baskets go with it
      // (vegetation reads `ctx.world.lampPosts.at`): every moved post record points at a Nevsky post
      let moved = 0;
      const P = o2.posts;
      for (let k = 0; k < P.length; k += POST_STRIDE) {
        if (Math.hypot(P[k + 2] - P[k], P[k + 3] - P[k + 1]) < 0.01) continue;
        moved++;
        const on = posts.some((q) => Math.hypot(q.x - P[k + 2], q.z - P[k + 3]) < 0.01);
        expect(on).toBe(true);
      }
      expect(moved).toBeGreaterThanOrEqual(o2.stats.aligned);
      // the partners `_pairs` adds without a prop are flagged with their yaw, so that flower baskets hang on them too
      // (`ctx.world.lampPosts.partners`): each stands on a Nevsky post and faces the roadway as that post does
      let partners = 0;
      for (let k = 0; k < P.length; k += POST_STRIDE) {
        expect(P[k + 4] === 0 || P[k + 4] === 1).toBe(true);
        if (!P[k + 4]) {
          expect(P[k + 5]).toBe(0);
          continue;
        }
        partners++;
        const q = posts.find((q) => Math.hypot(q.x - P[k + 2], q.z - P[k + 3]) < 0.01);
        expect(q).toBeTruthy();
        expect(Math.cos(P[k + 5] - q.yaw)).toBeGreaterThan(0.99);
      }
      // (in this bake every Nevsky post here already has a mapped post across, so `_pairs` adds none)
      expect(partners).toBe(o2.stats.paired || 0);
    }
  });

  it('gives a street lamp the type of its street, not of the sidewalk footway beside it', () => {
    // Nevsky 26 (tile 2, -2): the synthesised post at (42.7, 119.0) stands 1.2 m from a footway and 9.3 m from
    // the carriageway; it is one of Nevsky's twin posts, not a park lantern
    const t = tileOf('2_-2');
    const out = place('2_-2');
    const at = (x, y) => {
      for (let o = 0; o < out.lamps.length; o += LAMP_STRIDE) {
        if (Math.hypot(out.lamps[o] - 500 - x, -out.lamps[o + 2] + 500 - y) < 0.5) return out.lamps[o + 4];
      }
      return -1;
    };
    expect(at(42.68, 118.96)).toBe(TYPE.NEVSKY);
    // the park lanterns left in the tile stand on Malaya Konyushennaya (a pedestrian street) or by footways
    // alone: none has a carriageway within 12 m nearer than a pedestrian street
    const FOOTK = new Set(['footway', 'path', 'pedestrian', 'steps', 'cycleway']);
    const distTo = (w, px, py) => {
      const p = w.pl;
      let best = Infinity;
      for (let k = 0; k + 3 < p.length; k += 2) {
        const ax = p[k] / 100;
        const ay = p[k + 1] / 100;
        const ex = p[k + 2] / 100 - ax;
        const ey = p[k + 3] / 100 - ay;
        const L2 = ex * ex + ey * ey || 1e-9;
        const u = Math.max(0, Math.min(1, ((px - ax) * ex + (py - ay) * ey) / L2));
        best = Math.min(best, Math.hypot(px - ax - ex * u, py - ay - ey * u));
      }
      return best;
    };
    let wrong = 0;
    let park = 0;
    for (let o = 0; o < out.lamps.length; o += LAMP_STRIDE) {
      if (out.lamps[o + 4] !== TYPE.PARK) continue;
      park++;
      const x = out.lamps[o] - 500;
      const y = -out.lamps[o + 2] + 500;
      let road = Infinity;
      let ped = Infinity;
      for (const w of t.ways) {
        if (w.br || !Array.isArray(w.pl)) continue;
        if (w.k === 'pedestrian') ped = Math.min(ped, distTo(w, x, y));
        else if (!FOOTK.has(w.k)) road = Math.min(road, distTo(w, x, y));
      }
      if (road < 12 && road < ped) wrong++;
    }
    expect(park).toBeGreaterThan(0);
    expect(wrong).toBe(0);
  });

  it('puts a two-armed mast on the median of a dual carriageway', () => {
    // Sinopskaya embankment (tile 16, -4): the data has a row of lamps between its two carriageways
    const out = place('16_-4');
    expect(out.stats.median).toBeGreaterThanOrEqual(2);
    // the trams run in the middle of Liteyny: no mast between their tracks
    expect(place('7_-3').stats.median || 0).toBe(0);
    let two = 0;
    for (let o = 0; o < out.lamps.length; o += LAMP_STRIDE) if (out.lamps[o + 4] === TYPE.MAST2) two++;
    expect(two).toBeGreaterThanOrEqual(out.stats.median);
  });

  it('shortens the rays of neighbouring tiles against each other only where a house stands', () => {
    const a = place('5_-2');
    const b = place('5_-1');
    const before = Uint8Array.from(a.rays);
    const n = clipRays(a.lights, a.rays, b.border) + clipRays(b.lights, b.rays, a.border);
    expect(n).toBeGreaterThan(0);
    for (let k = 0; k < before.length; k++) expect(a.rays[k]).toBeLessThanOrEqual(before[k]);
  });

  it('hangs cable lamps over a narrow old lane (pereulok Grivtsova)', () => {
    const out = place('-1_-5');
    let cable = 0;
    for (let o = 0; o < out.lamps.length; o += LAMP_STRIDE) if (out.lamps[o + 4] === TYPE.CABLE) cable++;
    expect(cable).toBeGreaterThanOrEqual(1);
    let lampSpans = 0;
    let data = 0;
    for (let o = 0; o < out.spans.length; o += SPAN_STRIDE) {
      const kind = out.spans[o + 7];
      if (kind === WIRE.LAMP) lampSpans++;
      if (kind === WIRE.DATA) {
        data++;
        // roof to roof, sagging a few per cent of the span
        const L = Math.hypot(out.spans[o + 3] - out.spans[o], out.spans[o + 5] - out.spans[o + 2]);
        expect(out.spans[o + 6]).toBeGreaterThan(0.01 * L);
        expect(out.spans[o + 6]).toBeLessThan(0.06 * L + 0.01);
        expect(Math.min(out.spans[o + 1], out.spans[o + 4])).toBeGreaterThan(6);
      }
    }
    expect(lampSpans).toBeGreaterThanOrEqual(2 * cable);
    expect(data).toBeGreaterThan(0);
    // a cable lamp hangs about 8.7 m above the lane, under its cable
    for (let o = 0; o < out.lamps.length; o += LAMP_STRIDE) {
      if (out.lamps[o + 4] !== TYPE.CABLE) continue;
      expect(out.lamps[o + 1]).toBeGreaterThan(6.5);
      expect(out.lamps[o + 1]).toBeLessThan(11);
    }
  });

  it('lights the Palace Bridge from its own lanterns, on both railings, without lamp posts of its own', () => {
    const out = place('-2_0');
    expect(finite(out.lights)).toBe(true);
    const n = out.stats.bridgeLights;
    expect(n).toBeGreaterThanOrEqual(6);
    const m = out.lights.length / LIGHT_STRIDE;
    for (let k = m - n; k < m; k++) {
      const o = k * LIGHT_STRIDE;
      // a lantern 5.35 m above a deck that rises at most 4.7 m over the kerb
      expect(out.lights[o + 1]).toBeGreaterThan(5.4);
      expect(out.lights[o + 1]).toBeLessThan(10.5);
    }
    // in pairs across the deck, about its width apart
    const o0 = (m - n) * LIGHT_STRIDE;
    const across = Math.hypot(out.lights[o0] - out.lights[o0 + LIGHT_STRIDE], out.lights[o0 + 2] - out.lights[o0 + LIGHT_STRIDE + 2]);
    expect(across).toBeGreaterThan(18);
    expect(across).toBeLessThan(34);
    expect(out.stats.bridge).toBe(0);
  });

  it('classes the streets by tier', () => {
    expect(wayTier({ n: 'Невский проспект', k: 'primary' }, 0)).toBe('A');
    expect(['B', 'C', 'D', 'E']).toContain(wayTier({ n: 'улица Рубинштейна', k: 'residential' }, 1500));
  });
});

/* ------------------------------------------------------------------------------------------ the light */

function fakeCtx() {
  return { env: { uniforms: { uLampsOn: { value: 1 } } }, world: {}, renderer: null };
}

describe('lamps: light extension', () => {
  it('extends lit materials only, once, without redeclaring three.js varyings', () => {
    const ctx = fakeCtx();
    const LL = new LampLight(ctx, { fine: 64, coarse: 64 });
    const m = new MeshStandardMaterial();
    expect(LL.apply(m)).toBe(true);
    expect(LL.apply(m)).toBe(true);
    expect(LL.applied(m)).toBe(true);
    expect(LL.apply(new MeshBasicMaterial())).toBe(false);
    const off = new MeshLambertMaterial();
    off.userData.lampLight = false;
    expect(LL.apply(off)).toBe(false);
    const shader = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
    m.onBeforeCompile(shader, null);
    const f = shader.fragmentShader;
    expect(f).toContain('RE_Direct(llLight');
    expect(f.match(/varying vec3 vViewPosition;/g) || []).toHaveLength(1);
    // injected before the end of the lighting, where the geometry of the fragment is known
    expect(f.indexOf('llSample(llW')).toBeLessThan(f.indexOf('#include <lights_fragment_end>'));
    expect(f.indexOf('llSample(llW')).toBeGreaterThan(f.indexOf('#include <lights_fragment_begin>'));
    for (const k of ['uLampLightA0', 'uLampLightB1', 'uLampLightParams', 'uLampSpotP']) {
      expect(shader.uniforms[k]).toBe(ctx.env.uniforms[k]);
    }
    LL.dispose();
  });

  it('keeps point sources and headlight cones apart, normalises cone directions', () => {
    const ctx = fakeCtx();
    const LL = new LampLight(ctx, { fine: 64, coarse: 64 });
    const p = LL.addSource({ x: 1, y: 3, z: 2, color: 0xffd9a0, intensity: 100, radius: 12 });
    expect(p.spot).toBe(false);
    const cones = [];
    for (let k = 0; k < MAX_SPOTS + 3; k++) cones.push(LL.addSource({ x: k * 10, y: 0.7, z: 0, dx: 0, dy: -0.12, dz: -3, intensity: 1, range: 28, angle: 0.55, kind: 'headlight' }));
    LL._spotUniforms(true, { x: 0, y: 1.7, z: 0 });
    const U = ctx.env.uniforms;
    expect(U.uLampSpotN.value).toBe(MAX_SPOTS);
    for (let k = 0; k < MAX_SPOTS; k++) {
      const d = U.uLampSpotD.value[k];
      expect(Math.hypot(d.x, d.y, d.z)).toBeCloseTo(1, 5);
      // the nearest cones win
      expect(U.uLampSpotP.value[k].x).toBeLessThan(MAX_SPOTS * 10);
    }
    cones[0].set({ x: 500 });
    cones[1].update({ x: 600 });
    LL.removeSource(cones[2]);
    cones[3].remove();
    LL._spotUniforms(true, { x: 0, y: 1.7, z: 0 });
    expect(U.uLampSpotN.value).toBe(MAX_SPOTS);
    // off in the daytime
    LL._spotUniforms(false, { x: 0, y: 1.7, z: 0 });
    expect(U.uLampSpotN.value).toBe(0);
    p.remove();
    LL.dispose();
  });

  it('gives a headlight a dipped beam: soft at the bumper, longest on the road, cut off above the lamps', () => {
    const road = (fwd, side = 0) => beamLight(0.3, fwd, side, 0.7);
    // no hard near edge: the light grows from nothing over the first three metres
    expect(road(0.5)).toBeLessThan(0.1);
    expect(road(1.5)).toBeLessThan(0.5 * road(4));
    for (let f = 0.5; f < 4; f += 0.25) expect(road(f + 0.25) - road(f)).toBeLessThan(0.15 * road(4));
    // then it fades out to nothing at its range
    expect(road(4)).toBeGreaterThan(road(10));
    expect(road(10)).toBeGreaterThan(road(20));
    expect(road(20)).toBeGreaterThan(0);
    expect(road(28)).toBe(0);
    // to the side, behind, and on a wall above the lamps there is next to nothing
    expect(road(5, 6)).toBeLessThan(0.1 * road(5));
    expect(road(-2)).toBe(0);
    expect(beamLight(1, 6, 0, -1)).toBeLessThan(0.05 * beamLight(1, 6, 0, 0.3));
  });

  it('adds the directions of the lamps up and draws sodium light on surfaces duller than the lamp itself', () => {
    const ctx = fakeCtx();
    const LL = new LampLight(ctx, { fine: 64, coarse: 64 });
    const m = new MeshStandardMaterial();
    LL.apply(m);
    const shader = { vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader, uniforms: {} };
    m.onBeforeCompile(shader, {});
    // half way between two lamps their light falls at a slant from both sides: no more than the sine of it is left
    expect(shader.fragmentShader).toContain('E *= min(len, 1.0);');
    LL.dispose();
    const ratio = (c) => c[0] / c[2];
    expect(ratio(LIGHT_SURFACE_RGB[LIGHT.SODIUM])).toBeGreaterThan(4.5);
    expect(ratio(LIGHT_SURFACE_RGB[LIGHT.SODIUM])).toBeLessThan(6.5);
    expect(ratio(LIGHT_SURFACE_RGB[LIGHT.SODIUM])).toBeLessThan(ratio(LIGHT_RGB[LIGHT.SODIUM]));
  });

  it('describes its colours as linear warm, sodium and neutral light', () => {
    expect(LIGHT.SODIUM).toBe(1);
    for (const t of TYPES) {
      if (!t.heads.length) continue;
      expect(t.light.R).toBeGreaterThan(5);
      expect(t.light.I).toBeGreaterThan(0);
    }
  });
});
