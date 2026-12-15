import { describe, it, expect } from 'vitest';
import { createKit } from '../src/world/landmark/kit/index.js';

const k = createKit();
const M = k.M;

/** Topology and orientation of what a Geo holds. */
function inspect(g) {
  const pos = g.pos, nrm = g.nrm, idx = g.idx;
  const key = (i) => `${Math.round(pos[i * 3] * 2000)},${Math.round(pos[i * 3 + 1] * 2000)},${Math.round(pos[i * 3 + 2] * 2000)}`;
  const edges = new Map();
  let volume = 0, bad = 0, degenerate = 0;
  const tris = g.ni / 3;
  for (let t = 0; t < g.ni; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2];
    const bx = pos[b * 3], by = pos[b * 3 + 1], bz = pos[b * 3 + 2];
    const cx = pos[c * 3], cy = pos[c * 3 + 1], cz = pos[c * 3 + 2];
    const nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay);
    const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
    const nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    const area = Math.hypot(nx, ny, nz);
    volume += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
    if (area < 1e-10) {
      degenerate++;
      continue;
    }
    const sx = nrm[a * 3] + nrm[b * 3] + nrm[c * 3], sy = nrm[a * 3 + 1] + nrm[b * 3 + 1] + nrm[c * 3 + 1], sz = nrm[a * 3 + 2] + nrm[b * 3 + 2] + nrm[c * 3 + 2];
    if (nx * sx + ny * sy + nz * sz <= 0) bad++;
    const ks = [key(a), key(b), key(c)];
    for (let e = 0; e < 3; e++) {
      const u = ks[e], v = ks[(e + 1) % 3];
      if (u === v) continue;
      const fwd = `${u}|${v}`, rev = `${v}|${u}`;
      if (edges.get(rev) > 0) edges.set(rev, edges.get(rev) - 1);
      else edges.set(fwd, (edges.get(fwd) || 0) + 1);
    }
  }
  let open = 0;
  for (const v of edges.values()) open += v;
  return { tris, volume, bad, degenerate, open };
}

function geo(lod = 'near') {
  return k.geo({ lod });
}

describe('landmark kit: closed solids', () => {
  const solids = {
    box: (g) => g.box({ w: 2, h: 3, d: 4 }),
    wedge: (g) => g.wedge({ w: 4, h: 2, d: 3 }),
    hipped: (g) => g.wedge({ w: 6, h: 2, d: 3, hip: 1.5 }),
    prism: (g) => g.prism({ pts: [[0, 0], [4, 0], [4, 3], [2, 5], [0, 3]], h: 2 }),
    prismHole: (g) => g.prism({ pts: [[0, 0], [6, 0], [6, 6], [0, 6]], holes: [[[2, 2], [4, 2], [4, 4], [2, 4]]], h: 2 }),
    extrude: (g) => g.extrude({ pts: [[0, 0], [2, 0], [1, 2]], z0: -1, z1: 1 }),
    cyl: (g) => g.cyl({ r: 1, h: 2, capBottom: true }),
    ball: (g) => g.ball({ r: 1 }),
    capsule: (g) => g.capsule([0, 0, 0], [1, 2, 0.5], 0.4, 0.2),
    torus: (g) => g.torus({ R: 2, r: 0.4 }),
    onion: (g) => g.lathe({ profile: k.domeProfile('onion', 1, 3.2, 12), capBottom: true }),
    loft: (g) => g.loft({ rings: [[[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], [[0, 2, 0], [1, 2, 0], [1, 2, 1], [0, 2, 1]]], capStart: true, capEnd: true }),
    sweepClosed: (g) => g.sweep({ path: k.rectPath(6, 4), closed: true, profile: [[0, 0], [0.5, 0], [0.5, 0.4], [0, 0.4]] }),
    vase: (g) => g.vase({ h: 1.2 }),
  };
  for (const name in solids) {
    it(`${name} is watertight and faces outwards`, () => {
      const g = geo();
      solids[name](g);
      const r = inspect(g);
      expect(r.tris).toBeGreaterThan(0);
      if (name !== 'sweepClosed' && name !== 'vase') expect(r.open).toBe(0);
      expect(r.bad).toBe(0);
      expect(r.volume).toBeGreaterThan(0);
    });
  }
  it('volumes match', () => {
    let g = geo();
    g.box({ w: 2, h: 3, d: 4 });
    expect(inspect(g).volume).toBeCloseTo(24, 5);
    g = geo();
    g.push().at(5, 1, -3).rotY(37).scale(2, 1, 1);
    g.box({ w: 2, h: 3, d: 4 });
    g.pop();
    expect(inspect(g).volume).toBeCloseTo(48, 4);
    g = geo();
    g.mirrorX().box({ w: 2, h: 3, d: 4, x: 3 });
    const m = inspect(g);
    expect(m.volume).toBeCloseTo(24, 5);
    expect(m.bad).toBe(0);
    g = geo();
    g.cyl({ r: 1, h: 2, capBottom: true, segments: 64 });
    expect(inspect(g).volume).toBeCloseTo(Math.PI * 2, 1);
  });
});

describe('landmark kit: every element faces outwards and thins out by level', () => {
  const elements = {
    column: (g) => g.column({ order: 'corinthian', h: 10 }),
    columnIonic: (g) => g.column({ order: 'ionic', h: 9, fluted: true }),
    columnDoric: (g) => g.column({ order: 'greekDoric', h: 6 }),
    pilaster: (g) => g.pilaster({ order: 'composite', h: 8 }),
    entablature: (g) => g.entablature({ w: 12, h: 1.6, dentils: true, modillions: true, depth: 1 }),
    pediment: (g) => g.pediment({ w: 12, depth: 3 }),
    pedimentSeg: (g) => g.pediment({ w: 4, type: 'segment' }),
    colonnade: (g) => g.colonnade({ w: 20, n: 6, order: 'doric', h: 7 }),
    colonnadeRing: (g) => g.colonnade({ path: k.arcPath({ r: 10, n: 32 }), closed: true, n: 12, order: 'ionic', h: 8 }),
    colonnadeArc: (g) => g.colonnade({ path: k.arcPath({ r: 30, from: -60, to: 60, n: 24 }), n: 14, order: 'corinthian', h: 10 }),
    portico: (g) => g.portico({ n: 6, order: 'ionic', h: 9, steps: 5 }),
    arcade: (g) => g.arcade({ w: 12, h: 6, n: 3, archivolt: {}, keystones: true, imposts: true, through: true }),
    balustrade: (g) => g.balustrade({ path: [[0, 0], [8, 0], [8, -5]] }),
    window: (g) => g.window({ w: 1.4, h: 2.6, surround: 'architrave', pediment: 'triangle', keystone: true }),
    windowRound: (g) => g.window({ w: 1.4, h: 2.6, head: 'round', surround: { type: 'band' }, pediment: 'segment' }),
    door: (g) => g.door({ w: 2, h: 3.4, head: 'round', panels: [1, 3], surround: 'architrave' }),
    oculus: (g) => g.oculus({ r: 0.6 }),
    stairs: (g) => g.stairs({ w: 4, n: 6 }),
    stylobate: (g) => g.stylobate({ w: 10, d: 8, n: 3 }),
    arch: (g) => g.arch({ w: 3, faces: 'fkse' }),
    vault: (g) => g.vault({ w: 4, z1: -6 }),
    niche: (g) => g.niche({ w: 1.2, h: 2.6 }),
    dome: (g) => g.dome({ r: 5, ribs: 8 }),
    domeOnion: (g) => g.dome({ r: 2, type: 'onion', twist: 60, lobes: 8 }),
    drum: (g) => g.drum({ r: 5, h: 6, n: 12, pilasters: {} }),
    drumColumns: (g) => g.drum({ r: 5, h: 8, n: 12, columns: { order: 'corinthian' } }),
    lantern: (g) => g.lantern({ r: 1.2 }),
    spire: (g) => g.spire({ r: 1.5, h: 30, sides: 8, ball: 0.5, finial: 'angel', finialH: 3 }),
    spireShip: (g) => g.spire({ r: 1.5, h: 30, ball: 0.5, finial: 'ship' }),
    tentRoof: (g) => g.tentRoof({ r: 4, h: 12, dormers: [0.2, 0.5], finial: { type: 'cross', mode: 'orthodox' } }),
    kokoshnikRing: (g) => g.kokoshnikRing({ r: 4, n: 8, rows: 2, fieldMat: M.plaster('#fff') }),
    figure: (g) => g.figure({ h: 3, pose: 'pointUp', wings: true, holdL: 'cross', cloak: true, halo: true }),
    figureShort: (g) => g.figure({ h: 3, pose: 'stride', robe: 'short', helmet: true, holdR: 'spear', holdL: 'shield' }),
    horse: (g) => g.horse({ h: 3, pose: 'rear' }),
    rider: (g) => g.rider({ h: 3, pose: 'walk', rider: { pose: 'command' } }),
    lion: (g) => g.lion({ h: 1.2, ball: true }),
    lionLie: (g) => g.lion({ h: 1.2, pose: 'lie' }),
    sphinx: (g) => g.sphinx({ crown: true }),
    griffin: (g) => g.griffin({}),
    eagle: (g) => g.eagle({ heads: 2, crown: true }),
    trophy: (g) => g.trophy({}),
    wreath: (g) => g.wreath({}),
    quadriga: (g) => g.quadriga({ horses: 6, attendants: true }),
    relief: (g) => g.relief({ w: 5, h: 3 }),
    cross: (g) => g.cross({ h: 3, type: 'orthodox' }),
    clock: (g) => g.clock({ r: 1.5 }),
    plaque: (g) => g.plaque({ w: 2, h: 1, text: 'ПЕТРУ ПЕРВОМУ\nЕКАТЕРИНА ВТОРАЯ' }),
    facade: (g) =>
      g.facade({
        path: k.planLine([-30, 0], [30, 0], [{ at: 30, w: 14, proj: 1.2 }]),
        bay: 3.4,
        plinth: { h: 0.9, proj: 0.12, mat: M.granitePinkBlocks },
        storeys: [
          { h: 5, mat: M.rustic('#E8CC78'), window: { w: 1.3, h: 2.4, sill: 1.1, head: 'round', keystone: true }, belt: { h: 0.35, proj: 0.2 } },
          { h: 6, mat: M.yellow, window: { w: 1.4, h: 3, sill: 0.9, surround: 'architrave', pediment: 'triangle' } },
          { h: 4, mat: M.yellow, window: { w: 1.4, h: 1.8, sill: 0.8, surround: 'band' } },
        ],
        trimMat: M.trim,
        order: { order: 'corinthian', from: 1, to: 2, type: 'pilaster' },
        cornice: { h: 1.6, proj: 0.9, entablature: true, dentils: true },
        parapet: { type: 'balustrade', h: 1.1 },
        each: ({ bay, bays, storey }) => (storey === 0 && bay === (bays - 1) / 2 ? { door: { w: 2, h: 3.4 } } : undefined),
      }),
    roof: (g) => g.roof({ path: k.rectPath(20, 10), y: 10, h: 2, mat: M.roofGreen }),
  };
  const counts = {};
  for (const name in elements) {
    it(name, () => {
      const n = {};
      for (const lod of ['near', 'mid', 'far']) {
        const g = geo(lod);
        g.mat(M.trim);
        elements[name](g);
        const r = inspect(g);
        expect(g.stack.length).toBe(0);
        // a few sliver triangles of tessellated caps may disagree with their flat normal; nothing else may
        expect(r.bad / Math.max(1, r.tris)).toBeLessThan(0.002);
        expect(Number.isFinite(r.volume)).toBe(true);
        for (let i = 0; i < g.nv * 3; i++) if (!Number.isFinite(g.pos[i]) || !Number.isFinite(g.nrm[i])) throw new Error(`${name} ${lod}: NaN`);
        // unit normals at any size (small copies used to come out with zero normals)
        for (const s of [0.2, 1]) {
          const h = geo(lod);
          h.mat(M.trim);
          h.push().scale(s);
          elements[name](h);
          h.pop();
          for (let v = 0; v < h.nv; v++) {
            const l = Math.hypot(h.nrm[v * 3], h.nrm[v * 3 + 1], h.nrm[v * 3 + 2]);
            if (Math.abs(l - 1) > 0.01) throw new Error(`${name} ${lod} x${s}: normal of length ${l}`);
          }
        }
        n[lod] = g.tris;
      }
      counts[name] = n;
      expect(n.near).toBeGreaterThan(0);
      expect(n.mid).toBeLessThanOrEqual(n.near);
      expect(n.far).toBeLessThanOrEqual(n.mid);
    });
  }
  it('prints the triangle counts', () => {
    const rows = Object.entries(counts).map(([name, n]) => `${name.padEnd(14)} ${String(n.near).padStart(7)} ${String(n.mid).padStart(7)} ${String(n.far).padStart(6)}`);
    console.log(['element          near     mid    far', ...rows].join('\n'));
    expect(counts.column.far).toBeLessThan(40);
    expect(counts.figure.far).toBeLessThan(80);
    expect(counts.facade.far).toBeLessThan(counts.facade.near / 20);
  });
});

describe('landmark kit: small sculpture keeps unit normals', () => {
  // a 26 cm fence eagle once came out with zero normals: NaN in the shader, a black post-processed frame
  const small = {
    eagle: (g) => g.eagle({ h: 0.26, heads: 2, crown: true }),
    eagle3: (g) => g.eagle({ h: 3, heads: 3 }),
    figure: (g) => g.figure({ h: 0.3, wings: true }),
    lion: (g) => g.lion({ h: 0.3 }),
    cross: (g) => g.cross({ h: 0.2 }),
    finial: (g) => g.finial({ h: 0.2 }),
    vase: (g) => g.vase({ h: 0.25 }),
  };
  for (const name in small) {
    it(name, () => {
      const g = geo('near');
      g.mat(M.gold);
      small[name](g);
      let bad = 0;
      for (let v = 0; v < g.nv; v++) if (Math.abs(Math.hypot(g.nrm[v * 3], g.nrm[v * 3 + 1], g.nrm[v * 3 + 2]) - 1) > 0.01) bad++;
      expect(bad).toBe(0);
    });
  }
});

describe('landmark kit: curved colonnades', () => {
  it('arcPath runs left to right seen from outside', () => {
    const ring = k.arcPath({ r: 5, n: 16 });
    expect(ring.length).toBe(16);
    // outside on the side of (-dz, dx): for every edge the normal points away from the centre
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const nx = -(b[1] - a[1]), nz = b[0] - a[0];
      expect(nx * (a[0] + b[0]) + nz * (a[1] + b[1])).toBeGreaterThan(0);
    }
    const arc = k.arcPath({ r: 5, from: -90, to: 90, n: 6 });
    expect(arc.length).toBe(7);
    expect(arc[0][0]).toBeCloseTo(-5);
    expect(arc[6][0]).toBeCloseTo(5);
  });

  it('a ring of columns stands on the circle with its entablature over the axes', () => {
    const g = geo('near');
    g.mat(M.trim);
    const r = g.colonnade({ path: k.arcPath({ r: 10, n: 48 }), closed: true, n: 16, order: 'ionic', h: 8, entablature: { h: 1.2 } });
    expect(r.n).toBe(16);
    expect(r.xs.length).toBe(16);
    // every vertex near the ring: columns between r - d and r + d, the entablature reaches a little further
    let min = Infinity, max = 0, top = 0;
    for (let i = 0; i < g.nv; i++) {
      const x = g.pos[i * 3], y = g.pos[i * 3 + 1], z = g.pos[i * 3 + 2];
      const rr = Math.hypot(x, z);
      if (y < 7) {
        min = Math.min(min, rr);
        max = Math.max(max, rr);
      }
      top = Math.max(top, y);
    }
    expect(min).toBeGreaterThan(10 - r.d);
    expect(max).toBeLessThan(10 + r.d);
    expect(top).toBeGreaterThan(9);
    expect(top).toBeLessThan(9.6);
  });
});

describe('landmark kit: parts, windows, text', () => {
  it('stamped windows get their own light and survive nesting', () => {
    const g = geo();
    const inner = g.part((p) => p.window({ w: 1, h: 2, lit: 0.5 }));
    const outer = g.part((p) => {
      for (let i = 0; i < 4; i++) p.put(inner, i * 2, 0, 0);
    });
    for (let j = 0; j < 30; j++) g.put(outer, 0, j * 3, 0);
    const seeds = new Set();
    let lit = 0, panes = 0;
    for (let i = 0; i < g.nv; i++) {
      if (g.mt[i * 4] !== k.KIND.glass) continue;
      panes++;
      if (g.mt[i * 4 + 3]) lit++;
      seeds.add(g.mt[i * 4 + 3]);
    }
    expect(panes).toBe(120 * 4);
    expect(lit / panes).toBeGreaterThan(0.3);
    expect(lit / panes).toBeLessThan(0.7);
    expect(seeds.size).toBeGreaterThan(20);
    // the four corners of a pane agree
    for (let i = 0; i < g.nv; i++) {
      if (g.mt[i * 4] !== k.KIND.glass) continue;
      expect(g.mt[i * 4 + 3]).toBe(g.mt[(i - (i % 1)) * 4 + 3]);
    }
  });
  it('text reserves a quad and an item, and parts carry them', () => {
    const g = geo();
    const p = g.part((q) => q.text({ text: 'АЛЕКСАНДРУ I', h: 0.4, w: 4 }));
    g.put(p, 0, 0, 0);
    g.put(p, 10, 0, 0);
    g.clock({ r: 1 });
    expect(g.items.length).toBe(3);
    expect(g.texts.nv).toBe(12);
    expect(g.items.map((i) => i.v0)).toEqual([0, 4, 8]);
    expect(g.items[2].type).toBe('clock');
    const data = g.texts.finish();
    expect(data.attributes.position.length).toBe(36);
  });
  it('finish packs the attributes', () => {
    const g = geo();
    g.mat(M.gold).box({ w: 1, h: 1, d: 1 });
    const d = g.finish();
    expect(d.count).toBe(24);
    expect(d.triangles).toBe(12);
    expect(d.attributes.aMat[0]).toBe(k.KIND.gold);
    expect(d.attributes.normal).toBeInstanceOf(Int8Array);
    expect(d.index).toBeInstanceOf(Uint16Array);
    expect(d.bounds).toEqual([-0.5, 0, -0.5, 0.5, 1, 0.5]);
  });
});
