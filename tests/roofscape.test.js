import { describe, it, expect } from 'vitest';
import { MeshStandardMaterial, ShaderLib } from 'three';
import { applyRoofMaterial } from '../src/world/roofMaterial.js';
import { useCity } from '../src/cities/index.js';
import { roofLook, intervals, ROOF_SURF, METAL_FLAG } from '../src/world/geom/roofscape.js';
import { buildRoof } from '../src/world/geom/roofs.js';
import { buildBuildings } from '../src/world/geom/buildings.js';
import { Rng } from '../src/core/rng.js';

/** Rectangle ring in tile centimetres from metres, counter-clockwise. */
function rc(x0, y0, x1, y1) {
  return [x0 * 100, y0 * 100, x1 * 100, y0 * 100, x1 * 100, y1 * 100, x0 * 100, y1 * 100];
}

/**
 * A street along y = 100..114 m and a row of three old houses on its north side, wall to wall (party walls at
 * x = 50 and x = 80), their fronts on the line y = 116; a five-storey Soviet block with a flat roof behind.
 * Edge order of `rc`: south (the street front), east, north (the yard), west. Flags: 2 street, 1 party.
 */
function rowTile() {
  return {
    i: 0,
    j: 0,
    land: [[rc(0, 0, 250, 100)], [rc(0, 114, 250, 250)]],
    roads: [{ s: 'asphalt', p: [rc(0, 100, 250, 114)] }],
    water: [],
    areas: [],
    bridges: [],
    buildings: [
      { id: 11, k: 'apartments', h: 20, lv: 5, rs: 'gabled', rh: 3, era: 'historic', ar: 'eclectic', yr: 1890, p: [rc(20, 116, 50, 132)], wf: [[2, 1, 0, 0]] },
      { id: 12, k: 'apartments', h: 22, lv: 6, rs: 'hipped', rh: 3, era: 'historic', ar: 'eclectic', yr: 1885, p: [rc(50, 116, 80, 132)], wf: [[2, 1, 0, 1]] },
      { id: 13, k: 'apartments', h: 20, lv: 5, rs: 'hipped', rh: 3, era: 'historic', ar: 'classicism', yr: 1840, p: [rc(80, 116, 104, 132)], wf: [[2, 0, 0, 1]] },
      { id: 14, k: 'apartments', h: 15, lv: 5, rs: 'flat', rh: 0, era: 'soviet', ar: 'khrushchev', yr: 1962, p: [rc(140, 140, 200, 152)] },
    ],
  };
}

const PAVEMENT = 0.15;

/** Counts of vertices per surface code. */
function codes(mesh) {
  const s = mesh.attributes.aSurf;
  const out = new Map();
  for (let i = 0; i < s.length; i += 4) out.set(s[i], (out.get(s[i]) || 0) + 1);
  return out;
}

/** Vertices of one surface code: world positions. */
function verticesOf(mesh, code) {
  const s = mesh.attributes.aSurf;
  const p = mesh.attributes.position;
  const out = [];
  for (let i = 0; i < s.length / 4; i++) if (s[i * 4] === code) out.push([p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]);
  return out;
}

/** The relief meshes of the four quarters of the tile. */
function reliefs(tile) {
  const out = [];
  for (let c = 0; c < 4; c++) out.push(buildBuildings(tile, { lod: 'near', relief: c }));
  return out;
}

/**
 * The drainpipes on the street front y = 116 m (world z = -116): x of every pipe and, per pipe, the lowest and
 * highest point and the distance of its straight run from the wall.
 */
function streetPipes(meshes) {
  const v = [];
  for (const m of meshes) if (m) v.push(...verticesOf(m, ROOF_SURF.PIPE).filter((q) => q[2] > -116.01 && q[2] < -114.5));
  v.sort((a, b) => a[0] - b[0]);
  const pipes = [];
  for (const q of v) {
    let p = pipes[pipes.length - 1];
    if (!p || q[0] - p.xs[p.xs.length - 1] > 0.25) pipes.push((p = { xs: [], y0: Infinity, y1: -Infinity, off: [] }));
    p.xs.push(q[0]);
    p.y0 = Math.min(p.y0, q[1]);
    p.y1 = Math.max(p.y1, q[1]);
    if (q[1] > 2 && q[1] < 8) p.off.push(q[2] + 116);
  }
  return pipes
    .filter((p) => p.off.length > 0)
    .map((p) => ({ x: p.xs.reduce((s, x) => s + x, 0) / p.xs.length, y0: p.y0, y1: p.y1, off0: Math.min(...p.off), off1: Math.max(...p.off) }));
}

describe('roofLook', () => {
  const rect = [[0, 0, 24, 0, 24, 14, 0, 14]];
  const house = (id, extra = {}) => ({ id, k: 'apartments', h: 20, rs: 'gabled', rh: 3, era: 'historic', ar: 'eclectic', ...extra });
  const pitched = (b) => buildRoof(rect, { shape: b.rs, rh: b.rh, b });

  it('the tagged colour wins', () => {
    const b = house(5, { rc: '#8a4636' });
    const look = roofLook(b, pitched(b));
    expect(look.code).toBe(ROOF_SURF.METAL);
    expect(look.srgb).toEqual([0x8a, 0x46, 0x36]);
    expect(look.z & METAL_FLAG.PAINT).toBeTruthy();
    const grey = house(6, { rc: '#a8aeb0' });
    expect(roofLook(grey, pitched(grey)).z & METAL_FLAG.PAINT).toBe(0);
  });

  it('untagged roofs of old houses keep to the sheet-metal palette of 5.4', () => {
    // (oxide red fades to #9a5f4c, 5.4: both ends count as the red)
    const palette = ['#a7adb0', '#8b9195', '#8a4636', '#6e4b3b', '#5a5e61', '#4f6b57', '#9a5f4c'].map((h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16)));
    const used = new Set();
    for (let id = 1; id <= 300; id++) {
      const b = house(id);
      const look = roofLook(b, pitched(b));
      expect(look.code).toBe(ROOF_SURF.METAL);
      expect(look.y).toBeGreaterThanOrEqual(55); // seam pitch 0.55..0.70 m
      expect(look.y).toBeLessThanOrEqual(70);
      let best = Infinity;
      let k = -1;
      palette.forEach((c, i) => {
        const d = Math.hypot(c[0] - look.srgb[0], c[1] - look.srgb[1], c[2] - look.srgb[2]);
        if (d < best) [best, k] = [d, i];
      });
      expect(best).toBeLessThan(40);
      used.add(k === 6 ? 2 : k);
    }
    expect(used.size).toBe(6);
  });

  it('is the same on every call and for every part of one building', () => {
    const b = house(77);
    expect(roofLook(b, pitched(b))).toEqual(roofLook({ ...b }, pitched(b)));
  });

  it('gilding and copper are metals of their own', () => {
    const ring = [[]];
    for (let k = 0; k < 16; k++) ring[0].push(3 * Math.cos((k / 16) * 2 * Math.PI), 3 * Math.sin((k / 16) * 2 * Math.PI));
    const dome = (extra) => {
      const b = { id: 90, k: 'church', h: 30, rs: 'onion', rh: 6, era: 'historic', ar: 'eclectic', ...extra };
      return roofLook(b, buildRoof(ring, { shape: 'onion', rh: 6, b }));
    };
    expect(dome({ rm: 'gold' }).code).toBe(ROOF_SURF.GILT);
    expect(dome({ rc: '#d4af37' }).code).toBe(ROOF_SURF.GILT);
    expect(dome({ rm: 'copper' }).code).toBe(ROOF_SURF.PATINA);
    expect(dome({ rc: '#5a8f7a' }).code).toBe(ROOF_SURF.PATINA);
  });

  it('a flat roof of a Soviet block is felt, a flat top of an old house is low sheet metal', () => {
    const flat = (b) => roofLook(b, buildRoof(rect, { shape: 'flat', rh: 0, b }));
    expect(flat({ id: 3, k: 'apartments', h: 15, rs: 'flat', era: 'soviet', ar: 'khrushchev' }).code).toBe(ROOF_SURF.FLAT);
    const old = flat(house(4, { rs: 'flat', rh: 0 }));
    expect(old.code).toBe(ROOF_SURF.METAL);
    expect(old.z & METAL_FLAG.LOW).toBeTruthy();
  });
});

describe('intervals', () => {
  it('cuts a stretch into pieces of lo..hi metres where it can', () => {
    const r = new Rng(7);
    for (let len = 0; len <= 120; len += 0.25) {
      const n = intervals(len, 12, 20, r);
      expect(n).toBeGreaterThanOrEqual(1);
      if (len <= 20) expect(n).toBe(1);
      else {
        expect(len / n).toBeLessThanOrEqual(20 + 1e-9);
        if (Math.floor(len / 12) >= Math.ceil(len / 20)) expect(len / n).toBeGreaterThanOrEqual(12 - 1e-9);
      }
    }
  });
});

describe('roofscape in the building mesh', () => {
  const tile = rowTile();
  const near = buildBuildings(tile, { lod: 'near' });
  const mid = buildBuildings(tile, { lod: 'mid' });
  const plain = buildBuildings(tile, { lod: 'near', roofscape: false });

  it('every roof surface carries a roof code', () => {
    const c = codes(near.mesh);
    expect(c.get(1) || 0).toBe(0); // no plain roof left
    for (const code of [ROOF_SURF.METAL, ROOF_SURF.FLAT, ROOF_SURF.MASONRY, ROOF_SURF.SHEET]) expect(c.get(code) || 0).toBeGreaterThan(0);
    for (const code of c.keys()) if (code >= 64) expect(code).toBeLessThan(128);
  });

  it('roofscape: false leaves the plain roofs of the mesher', () => {
    const c = codes(plain.mesh);
    expect(c.get(1) || 0).toBeGreaterThan(0);
    for (const code of c.keys()) expect(code).toBeLessThan(64);
  });

  it('near carries the busy top, mid only what is seen from afar', () => {
    const n = near.stats.roofscape;
    const m = mid.stats.roofscape;
    expect(n.chimneyN).toBeGreaterThan(m.chimneyN);
    expect(n.dormerN || 0).toBeGreaterThan(0);
    expect(m.dormerN || 0).toBe(0);
    expect(m.railN || 0).toBe(0);
    expect(m.aerialN || 0).toBe(0);
    expect(m.hatchN || 0).toBe(0);
    const extraNear = near.mesh.triangles - plain.mesh.triangles;
    const extraMid = mid.stats.roofscape.crest + mid.stats.roofscape.chimney;
    expect(extraMid).toBeLessThan(extraNear / 3);
  });

  it('chimneys stand on the roofs of their houses', () => {
    const v = verticesOf(near.mesh, ROOF_SURF.MASONRY).filter((q) => q[0] < 110 && q[2] < -110);
    expect(v.length).toBeGreaterThan(0);
    for (const [x, y, z] of v) {
      expect(x).toBeGreaterThan(19.5);
      expect(x).toBeLessThan(104.5);
      expect(-z).toBeGreaterThan(115.5);
      expect(-z).toBeLessThan(132.5);
      expect(y).toBeGreaterThan(16); // above the lowest eaves
      expect(y).toBeLessThan(28);
    }
  });

  it('is the same on every build', () => {
    const again = buildBuildings(rowTile(), { lod: 'near' });
    expect(again.mesh.triangles).toBe(near.mesh.triangles);
    expect(Array.from(again.mesh.attributes.position)).toEqual(Array.from(near.mesh.attributes.position));
  });

  it('keeps the drainpipes out of the flat mesh (they come with the relief)', () => {
    expect(codes(near.mesh).get(ROOF_SURF.PIPE) || 0).toBe(0);
    expect(codes(mid.mesh).get(ROOF_SURF.PIPE) || 0).toBe(0);
  });
});

describe('drainpipes', () => {
  const tile = rowTile();
  const quarters = reliefs(tile);
  const shells = quarters.map((q) => q.shell);
  const pipes = streetPipes(shells);

  it('every front has a pipe near each end, 0.3-0.6 m from the party line or a little further to the next pier', () => {
    for (const [x0, x1] of [[20, 50], [50, 80], [80, 104]]) {
      const mine = pipes.filter((p) => p.x > x0 && p.x < x1);
      expect(mine.length).toBeGreaterThanOrEqual(2);
      expect(mine[0].x - x0).toBeGreaterThanOrEqual(0.3 - 0.05);
      expect(mine[0].x - x0).toBeLessThanOrEqual(0.6 + 1.25);
      expect(x1 - mine[mine.length - 1].x).toBeGreaterThanOrEqual(0.3 - 0.05);
      expect(x1 - mine[mine.length - 1].x).toBeLessThanOrEqual(0.6 + 1.25);
      for (let k = 1; k < mine.length; k++) {
        expect(mine[k].x - mine[k - 1].x).toBeGreaterThan(1.2);
        expect(mine[k].x - mine[k - 1].x).toBeLessThan(20 + 2 * 2.5 + 0.1);
      }
    }
    // the two houses at a party line both bring their own pipe
    for (const xp of [50, 80]) expect(pipes.filter((p) => Math.abs(p.x - xp) < 2).length).toBe(2);
  });

  it('hang off the wall, from an outlet above the pavement up to a funnel under the eaves', () => {
    for (const p of pipes) {
      expect(p.off0).toBeGreaterThanOrEqual(0.1);
      expect(p.off1).toBeLessThan(1.2);
      expect(p.y0).toBeGreaterThan(PAVEMENT + 0.1);
      expect(p.y0).toBeLessThan(PAVEMENT + 0.4);
      const eaves = p.x > 50 && p.x < 80 ? 19 : 17;
      expect(p.y1).toBeLessThanOrEqual(eaves + 0.01);
      expect(p.y1).toBeGreaterThan(eaves - 1.6);
    }
  });

  it('are drawn once, by the quarter that shows their wall', () => {
    const owner = new Map();
    let total = 0;
    shells.forEach((q, c) => {
      if (!q) return;
      for (const [x, y, z] of verticesOf(q, ROOF_SURF.PIPE)) {
        const key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
        // a pipe built by two quarters would show the same points in both
        expect(owner.has(key) && owner.get(key) !== c).toBe(false);
        owner.set(key, c);
        total++;
      }
    });
    expect(total).toBeGreaterThan(0);
    const n = quarters.reduce((s, q) => s + ((q.stats.roofscape && q.stats.roofscape.pipeN) || 0), 0);
    expect(n).toBeGreaterThanOrEqual(pipes.length);
  });

  it('a flat-roofed Soviet block drains inside: no pipes on its walls', () => {
    for (const q of shells) {
      if (!q) continue;
      const v = verticesOf(q, ROOF_SURF.PIPE).filter(([x, , z]) => x > 139 && x < 201 && -z > 139 && -z < 153);
      expect(v.length).toBe(0);
    }
  });

  it('are the same on every build', () => {
    const again = streetPipes(reliefs(rowTile()).map((q) => q.shell));
    expect(again).toEqual(pipes);
  });
});

describe('gilding under a blue sky', () => {
  const shader = () => {
    const m = applyRoofMaterial(new MeshStandardMaterial());
    const sh = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
    m.onBeforeCompile(sh, { capabilities: {} });
    return sh.fragmentShader;
  };
  it('mirrors less of its colour in Moscow; the shader of Petersburg has not a word of it', async () => {
    await useCity('msk');
    const golden = shader();
    await useCity('spb');
    const plain = shader();
    const line = golden.split('\n').filter((l) => /roofCode > 66\.5 .*radiance = mix/.test(l));
    expect(line).toHaveLength(1);
    expect(plain).not.toMatch(/roofCode > 66\.5 .*radiance/);
    expect(golden.length).toBeGreaterThan(plain.length);
  });
});
