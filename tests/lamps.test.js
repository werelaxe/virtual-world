import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { MeshStandardMaterial, MeshLambertMaterial, MeshBasicMaterial, ShaderLib } from 'three';
import { buildModels, packModels, sizeClasses } from '../src/world/lamps/geometry.js';
import { TYPES, TYPE, TYPE_COUNT, MAT, emits, headWorld, LAMP_STRIDE, LIGHT_STRIDE, SPAN_STRIDE, RAYS, FLAG, LIGHT } from '../src/world/lamps/catalog.js';
import { placeTile, castRays, buildingEdges, wayTier } from '../src/world/lamps/place.js';
import { writeLampMatrix } from '../src/world/lamps/batch.js';
import { LampLight, MAX_SPOTS } from '../src/world/lamps/light.js';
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
    // the posts the baskets hang on
    expect(out.posts.length).toBe(6);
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

  it('describes its colours as linear warm, sodium and neutral light', () => {
    expect(LIGHT.SODIUM).toBe(1);
    for (const t of TYPES) {
      if (!t.heads.length) continue;
      expect(t.light.R).toBeGreaterThan(5);
      expect(t.light.I).toBeGreaterThan(0);
    }
  });
});
