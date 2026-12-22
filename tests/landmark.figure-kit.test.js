// The sculpted human figure of the landmark kit (src/world/landmark/kit/figure/): every garment, face, head of
// hair, beard, headdress, mantle wrap, cloak and build builds at every detail step and level, with finite
// positions, unit normals and faces turned outwards; the budgets of the three steps; what the functions return.
import { describe, it, expect, vi } from 'vitest';
import { createKit } from '../src/world/landmark/kit/index.js';
import { GARMENTS } from '../src/world/landmark/kit/figure/garments.js';
import { HAIR, BEARD } from '../src/world/landmark/kit/figure/hair.js';
import { FACE, faceParams } from '../src/world/landmark/kit/figure/head.js';
import { BUILDS } from '../src/world/landmark/kit/figure/body.js';
import { WRAPS } from '../src/world/landmark/kit/figure/drapery.js';
import { POSES } from '../src/world/landmark/kit/figure/api.js';
import { ABUNDANCE, MARSHAL, FLORA, SATURN, APOLLO_BUST } from '../src/world/landmark/demo/sculpture-demo.js';

// a carved figure builds in 0.1 s; several agents share the machine, and a loaded one is fifty times slower
vi.setConfig({ testTimeout: 60000 });

const k = createKit();
const M = k.M;

/** What a Geo holds: triangles, faces that disagree with their vertex normals, bad numbers, bounds. */
function inspect(g) {
  const pos = g.pos, nrm = g.nrm, idx = g.idx;
  let bad = 0, nan = 0, unit = 0;
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let t = 0; t < g.ni; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2];
    const bx = pos[b * 3], by = pos[b * 3 + 1], bz = pos[b * 3 + 2];
    const cx = pos[c * 3], cy = pos[c * 3 + 1], cz = pos[c * 3 + 2];
    const nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay);
    const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
    const nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.hypot(nx, ny, nz) < 1e-10) continue;
    const sx = nrm[a * 3] + nrm[b * 3] + nrm[c * 3], sy = nrm[a * 3 + 1] + nrm[b * 3 + 1] + nrm[c * 3 + 1], sz = nrm[a * 3 + 2] + nrm[b * 3 + 2] + nrm[c * 3 + 2];
    if (nx * sx + ny * sy + nz * sz <= 0) bad++;
  }
  for (let v = 0; v < g.nv; v++) {
    const x = nrm[v * 3], y = nrm[v * 3 + 1], z = nrm[v * 3 + 2];
    for (let q = 0; q < 3; q++) {
      const p = pos[v * 3 + q];
      if (!Number.isFinite(p)) nan++;
      else {
        if (p < lo[q]) lo[q] = p;
        if (p > hi[q]) hi[q] = p;
      }
    }
    if (!Number.isFinite(x + y + z)) nan++;
    else if (Math.abs(Math.hypot(x, y, z) - 1) > 0.01) unit++;
  }
  return { tris: g.ni / 3, bad, nan, unit, lo, hi };
}

function build(o, lod = 'near', mat = M.statueMarble, fn = 'figure') {
  const g = k.geo({ lod });
  g.mat(mat);
  const out = g[fn](o);
  expect(g.stack.length).toBe(0);
  return { g, out, ...inspect(g) };
}

/** Every variant builds clean at each detail step on the near level, and on the mid and far levels. */
function sound(name, o) {
  const n = {};
  for (const detail of ['low', 'medium', 'high']) {
    const r = build({ h: 2, seed: 5, ...o, detail });
    expect(r.nan, `${name} ${detail}: NaN`).toBe(0);
    expect(r.unit, `${name} ${detail}: normals that are not unit`).toBe(0);
    // carved folds lean over their valleys and locks of hair overlap: a few faces there disagree with the
    // smoothed normals; a part turned inside out would be tens of per cent
    expect(r.bad / r.tris, `${name} ${detail}: faces turned inwards`).toBeLessThan(detail === 'low' ? 0.005 : 0.025);
    // it stands on the ground and is as tall as asked
    expect(r.lo[1]).toBeGreaterThan(-0.03);
    expect(r.hi[1]).toBeGreaterThan(1.6);
    expect(r.hi[1]).toBeLessThan(3.4);
    n[detail] = r.tris;
  }
  for (const lod of ['mid', 'far']) {
    const r = build({ h: 2, seed: 5, ...o, detail: 'high' }, lod);
    expect(r.nan + r.unit, `${name} ${lod}`).toBe(0);
    n[lod] = r.tris;
  }
  expect(n.low).toBeLessThan(n.medium);
  expect(n.medium).toBeLessThan(n.high);
  // the mid level of a carved statue is the low figure; far is a silhouette
  expect(n.mid).toBeLessThanOrEqual(n.low);
  expect(n.far).toBeLessThan(120);
  return n;
}

describe('figure kit: the wardrobe', () => {
  for (const dress of Object.keys(GARMENTS)) {
    it(`dress ${dress}`, () => {
      const n = sound(dress, { dress });
      expect(n.low).toBeLessThan(1400);
      expect(n.high).toBeLessThan(24000);
    });
  }
  for (const wrap of Object.keys(WRAPS)) {
    it(`mantle wrap ${wrap}, its end over an arm, blown out`, () => {
      sound(wrap, { female: true, mantle: { wrap, over: 'R', arm: 'L', fly: 1, cling: 0.7 }, pose: 'holdChest' });
      sound(wrap, { robe: 'none', mantle: { wrap, folds: 14, deep: 1.3, cling: 1 } });
    });
  }
  for (const style of ['back', 'chlamys', 'cape', 'ermine']) {
    it(`cloak ${style}`, () => {
      sound(style, { cloak: { style } });
    });
  }
  it('the end of a mantle over one shoulder, on either side', () => {
    for (const side of ['L', 'R']) {
      sound('shoulder ' + side, { female: true, sleeves: false, mantle: { wrap: 'swag', over: side }, cloak: { style: 'shoulder', side, to: 0.585 } });
    }
    // it lies on the shoulder it is thrown over and stands off the arm there
    const half = (o, sgn) => {
      const r = build({ h: 2, detail: 'high', female: true, pose: 'stand', ...o });
      let w = 0;
      for (let v = 0; v < r.g.nv; v++) {
        const y = r.g.pos[v * 3 + 1];
        if (y > 1.45 && y < 1.6) w = Math.max(w, sgn * r.g.pos[v * 3]);
      }
      return w;
    };
    const bare = half({}, 1);
    expect(half({ cloak: { style: 'shoulder', side: 'L' } }, 1)).toBeGreaterThan(bare + 0.006);
    expect(half({ cloak: { style: 'shoulder', side: 'L' } }, -1)).toBeCloseTo(half({}, -1), 3);
    expect(half({ cloak: { style: 'shoulder', side: 'R' } }, -1)).toBeGreaterThan(half({}, -1) + 0.006);
  });
  it('a mantle is worn over a coat, not inside it', () => {
    sound('mantle over a uniform', { dress: 'uniform', mantle: { wrap: 'diagonal', over: 'L', hem: 0.1, vol: 1.25 }, cloak: { style: 'back', to: 0.1 } });
    // how far the front of the figure stands out at the height of the hips
    const front = (o) => {
      const r = build({ h: 2, detail: 'high', pose: 'stand', dress: 'uniform', ...o });
      let z = 0;
      for (let v = 0; v < r.g.nv; v++) {
        const y = r.g.pos[v * 3 + 1];
        if (y > 0.95 && y < 1.15 && Math.abs(r.g.pos[v * 3]) < 0.12) z = Math.max(z, r.g.pos[v * 3 + 2]);
      }
      return z;
    };
    expect(front({ mantle: { wrap: 'diagonal', over: 'L', hem: 0.1 } })).toBeGreaterThan(front({}) + 0.02);
  });
  it('the end of a mantle over a shoulder covers a forearm folded against the body', () => {
    // the left hand lies on the breast: the cloth goes round the elbow and the forearm, the hand comes out in front
    const o = { h: 2, detail: 'high', female: true, sleeves: false, pose: 'abundance' };
    const bare = build(o), worn = build({ ...o, cloak: { style: 'shoulder', side: 'L', to: 0.545 } });
    const reach = (r) => {
      let w = 0;
      for (let v = 0; v < r.g.nv; v++) {
        const y = r.g.pos[v * 3 + 1];
        if (y > 1.2 && y < 1.4) w = Math.max(w, r.g.pos[v * 3]);
      }
      return w;
    };
    // (the elbow is the widest point of the bare figure there; the cloth stands off it)
    expect(reach(worn)).toBeGreaterThan(reach(bare) + 0.008);
    expect(worn.bad / worn.tris).toBeLessThan(0.025);
  });
  it('a cloak that hangs free of the body has an inside (surfaces show from one side only)', () => {
    // faces behind the legs turned to the front: what a walker in front of the statue sees of the cloak
    const inner = (o) => {
      const r = build({ h: 2, detail: 'high', robe: 'none', pose: 'stand', ...o });
      const pos = r.g.pos, idx = r.g.idx;
      let n = 0;
      for (let t = 0; t < r.g.ni; t += 3) {
        const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
        const nz = (pos[b] - pos[a]) * (pos[c + 1] - pos[a + 1]) - (pos[b + 1] - pos[a + 1]) * (pos[c] - pos[a]);
        const y = (pos[a + 1] + pos[b + 1] + pos[c + 1]) / 3, z = (pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3;
        if (nz > 0 && y > 0.5 && y < 0.8 && z < -0.14) n++;
      }
      return n;
    };
    expect(inner({})).toBe(0);
    expect(inner({ cloak: true })).toBeGreaterThan(20);
    expect(inner({ cloak: { style: 'chlamys' } })).toBeGreaterThan(10);
  });
  it('the coats: cuts, collars, cuffs and trim', () => {
    for (const cut of ['frock', 'uniform', 'justaucorps']) {
      sound(cut, { robe: 'coat', coat: { cut, cuffs: true }, epaulettes: true, sash: 'R', star: true, boots: cut === 'uniform' });
    }
    sound('fur', { robe: 'coat', fur: true, pose: 'seated', seat: true });
  });
  it('fold controls change the carving, the seed varies it, the same options repeat it', () => {
    const base = { h: 2, detail: 'high', female: true, robe: { kind: 'long' }, seed: 3 };
    const a = build(base), b = build(base);
    expect(a.g.nv).toBe(b.g.nv);
    let same = true;
    for (let i = 0; i < a.g.nv * 3; i++) if (a.g.pos[i] !== b.g.pos[i]) same = false;
    expect(same).toBe(true);
    const differs = (o) => {
      const c = build(o);
      if (c.g.nv !== a.g.nv) return true;
      for (let i = 0; i < a.g.nv * 3; i++) if (Math.abs(a.g.pos[i] - c.g.pos[i]) > 1e-4) return true;
      return false;
    };
    expect(differs({ ...base, seed: 4 })).toBe(true);
    expect(differs({ ...base, robe: { kind: 'long', cling: 1 } })).toBe(true);
    expect(differs({ ...base, robe: { kind: 'long', deep: 1.6 } })).toBe(true);
    expect(differs({ ...base, robe: { kind: 'long', folds: 9 } })).toBe(true);
    expect(differs({ ...base, robe: { kind: 'long', blow: { amount: 0.1 } } })).toBe(true);
    // a clinging gown is narrower at the knees than a hanging one
    const width = (o) => {
      const c = build(o);
      let w = 0;
      for (let v = 0; v < c.g.nv; v++) {
        const y = c.g.pos[v * 3 + 1];
        if (y > 0.5 && y < 0.6) w = Math.max(w, Math.hypot(c.g.pos[v * 3], c.g.pos[v * 3 + 2]));
      }
      return w;
    };
    expect(width({ ...base, robe: { kind: 'long', cling: 1 }, pose: 'stand' })).toBeLessThan(width({ ...base, pose: 'stand' }));
  });
});

describe('figure kit: heads', () => {
  for (const face of Object.keys(FACE)) {
    it(`face ${face}`, () => {
      sound(face, { face, robe: 'none', child: face === 'child' });
      sound(face + ' f', { face, female: true, child: face === 'child' });
    });
  }
  it('face numbers: a type, the sex and the caller’s own numbers', () => {
    const m = faceParams({}, { fem: false }), f = faceParams({}, { fem: true });
    expect(f.brow).toBeLessThan(m.brow);
    expect(f.jawW).toBeLessThan(m.jawW);
    const p = faceParams({ face: { type: 'portrait', noseHook: 0.9, doubleChin: 0.7 } }, { fem: false });
    expect(p.noseHook).toBe(0.9);
    expect(p.doubleChin).toBe(0.7);
    expect(p.pupils).toBe(true);
    expect(faceParams({}, { child: true }).type).toBe('child');
    // a profile changes the head that is carved
    const a = build({ h: 2, detail: 'high', robe: 'none', hair: 'bald' });
    const b = build({ h: 2, detail: 'high', robe: 'none', hair: 'bald', face: { type: 'portrait', noseProj: 1.5, noseHook: 0.9 } });
    expect(b.hi[2]).toBeGreaterThan(a.hi[2] - 1e-6);
    let moved = 0;
    for (let i = 0; i < a.g.nv * 3; i++) if (Math.abs(a.g.pos[i] - b.g.pos[i]) > 1e-4) moved++;
    expect(moved).toBeGreaterThan(50);
  });
  for (const hair of [...Object.keys(HAIR), 'bald']) {
    it(`hair ${hair}`, () => {
      sound(hair, { hair, robe: 'none' });
      sound(hair + ' f', { hair: { style: hair, locks: 2 }, female: true });
    });
  }
  for (const beard of Object.keys(BEARD)) {
    it(`beard ${beard}`, () => {
      sound(beard, { beard, moustache: true, robe: 'none', hair: 'balding', face: 'old' });
    });
  }
  for (const headdress of ['diadem', 'wreath', 'feathers', 'helmet', 'crown', 'veil', 'cap']) {
    it(`headdress ${headdress}`, () => {
      sound(headdress, { headdress, female: true });
      sound(headdress + ' m', { headdress, robe: 'short', hair: 'curls' });
    });
  }
  it('hair has volume: it stands off the skull, and a wig further than cropped hair', () => {
    const top = (o) => build({ h: 2, detail: 'high', robe: 'none', pose: 'stand', ...o });
    const bald = top({ hair: 'bald' }), short = top({ hair: 'short' }), allonge = top({ hair: 'allonge' });
    const halfWidthAtHead = (r) => {
      let w = 0;
      for (let v = 0; v < r.g.nv; v++) if (r.g.pos[v * 3 + 1] > 1.74) w = Math.max(w, Math.abs(r.g.pos[v * 3]));
      return w;
    };
    expect(halfWidthAtHead(short)).toBeGreaterThan(halfWidthAtHead(bald) + 0.004);
    expect(halfWidthAtHead(allonge)).toBeGreaterThan(halfWidthAtHead(short) + 0.01);
  });
  it('a bust carves the same head', () => {
    for (const detail of ['low', 'medium', 'high']) {
      for (const o of [{ beard: 'long', hair: 'curls', drape: true }, { female: true, hair: 'knot', headdress: 'diadem', look: -15, tilt: 6 }, { clothed: 'coat', hair: 'queue', face: 'portrait' }]) {
        const r = build({ h: 0.8, ...o, detail }, 'near', M.statueMarble, 'bust');
        expect(r.nan + r.unit).toBe(0);
        expect(r.bad / r.tris).toBeLessThan(0.025);
        expect(r.out.top).toBeCloseTo(0.8, 5);
        expect(r.out.head[1]).toBeGreaterThan(0.5);
        expect(r.out.head[1]).toBeLessThan(0.8);
        expect(r.hi[1]).toBeGreaterThan(0.74);
        expect(r.hi[1]).toBeLessThan(0.95);
      }
    }
    const far = build({ h: 0.8 }, 'far', M.statueMarble, 'bust');
    expect(far.tris).toBeLessThan(120);
  });
  it('a bust has shoulders, a mantle of rolled pleats, or a coat with its collar and orders', () => {
    const b = (o, detail = 'high') => build({ h: 0.8, ...o, detail }, 'near', M.statueMarble, 'bust');
    const width = (r) => r.hi[0] - r.lo[0];
    // the stumps of the arms stand out beside the chest; `stumps: false` leaves the chest alone
    const plain = b({ stumps: false }), round = b({});
    expect(width(round)).toBeGreaterThan(width(plain) + 0.01);
    expect(round.tris - plain.tris).toBeLessThan(300);
    // the mantle: carved rolls at the high step, one cheap roll at the low step
    expect(b({ drape: true }).tris - round.tris).toBeGreaterThan(700);
    expect(b({ drape: true }, 'low').tris - b({}, 'low').tris).toBeLessThan(120);
    for (const o of [{ ...APOLLO_BUST }, { clothed: 'uniform', epaulettes: true, sash: 'R', star: true, face: 'portrait' }, { clothed: 'coat', hair: 'wig' }, { female: true, clothed: true, drape: true, headdress: 'veil', face: 'matron' }]) {
      for (const detail of ['low', 'medium', 'high']) {
        const r = b({ ...o, h: 0.8 }, detail);
        expect(r.nan + r.unit).toBe(0);
        expect(r.bad / r.tris).toBeLessThan(0.025);
        // nothing hangs below the cut of the chest (a ribbon ends there)
        expect(r.lo[1]).toBeGreaterThan(-0.001);
      }
    }
    // a uniform is more than a bare chest: collar, epaulettes, ribbon, star
    expect(b({ clothed: 'uniform', epaulettes: true, sash: 'R', star: true }).tris).toBeGreaterThan(b({ clothed: 'uniform' }).tris + 300);
  });
});

describe('figure kit: bodies', () => {
  for (const b of Object.keys(BUILDS)) {
    it(`build ${b}`, () => {
      sound(b, { build: b, robe: 'none' });
      sound(b + ' f', { build: b, female: true, dress: 'hipMantle' });
    });
  }
  it('a child, a custom build', () => {
    sound('child', { h: 1.9, child: true, robe: 'none', hair: 'curls' });
    sound('custom', { build: { type: 'stout', belly: 0.6, limb: 1.2 }, robe: 'none' });
  });
  it('builds differ where they should', () => {
    const girth = (o, y0, y1) => {
      const r = build({ h: 2, detail: 'high', robe: 'none', pose: 'stand', ...o });
      let w = 0;
      for (let v = 0; v < r.g.nv; v++) {
        const y = r.g.pos[v * 3 + 1];
        if (y > y0 && y < y1 && Math.abs(r.g.pos[v * 3]) < 0.16) w = Math.max(w, r.g.pos[v * 3 + 2]);
      }
      return w;
    };
    // the paunch of a stout man stands out in front of a normal belly
    expect(girth({ build: 'stout' }, 1.1, 1.25)).toBeGreaterThan(girth({}, 1.1, 1.25) + 0.01);
    const width = (o) => {
      const r = build({ h: 2, detail: 'high', robe: 'none', pose: 'stand', ...o });
      let w = 0;
      for (let v = 0; v < r.g.nv; v++) {
        const y = r.g.pos[v * 3 + 1];
        if (y > 1.5 && y < 1.66) w = Math.max(w, Math.abs(r.g.pos[v * 3]));
      }
      return w;
    };
    expect(width({ build: 'heroic' })).toBeGreaterThan(width({ build: 'youth' }) + 0.01);
  });
  it('weight on one leg: the hip swings out over it and the head stays over the foot', () => {
    const r = build({ h: 2, detail: 'high', robe: 'none', pose: 'contrapposto' });
    const s = build({ h: 2, detail: 'high', robe: 'none', pose: 'stand' });
    const hipX = (q) => {
      let lo = Infinity, hi = -Infinity;
      for (let v = 0; v < q.g.nv; v++) {
        const y = q.g.pos[v * 3 + 1];
        if (y > 0.95 && y < 1.05) {
          lo = Math.min(lo, q.g.pos[v * 3]);
          hi = Math.max(hi, q.g.pos[v * 3]);
        }
      }
      return (lo + hi) / 2;
    };
    const shift = hipX(r) - hipX(s);
    expect(Math.abs(shift)).toBeGreaterThan(0.015);
    // the head stands over the foot that carries the weight (the side the hip swings to), not beyond it
    expect(Math.sign(r.out.head[0])).toBe(Math.sign(shift));
    expect(Math.abs(r.out.head[0])).toBeLessThan(0.19);
  });
  it('hands close on what they hold and feet have toes, sandals or shoes', () => {
    const tris = (o) => build({ h: 2, detail: 'high', robe: 'none', pose: 'stand', ...o }).tris;
    const bare = tris({});
    expect(tris({ sandals: true })).toBeGreaterThan(bare);
    // a shoe is plainer than five toes
    expect(tris({ shoes: true })).toBeLessThan(bare);
    for (const hand of ['open', 'hold', 'fist', 'point', 'breast', 'flat', 'up']) {
      const r = build({ h: 2, detail: 'high', robe: 'none', handR: hand, handL: hand });
      expect(r.nan + r.unit, hand).toBe(0);
    }
    // the hand that holds a staff is at the staff
    const r = build({ h: 2, detail: 'high', holdR: 'staff', pose: 'stand' });
    expect(r.out.handR[0]).toBeLessThan(-0.1);
    expect(r.out.handR[1]).toBeGreaterThan(0.6);
  });
});

describe('figure kit: attributes', () => {
  const held = ['cross', 'staff', 'spear', 'banner', 'trident', 'sword', 'shield', 'club', 'torch', 'trumpet', 'wreath', 'flowers', 'garland', 'cornucopia', 'branch', 'palm', 'scroll', 'book', 'mirror', 'scales', 'sceptre', 'globe', 'lyre', 'mask', 'vessel', 'urn', 'jug', 'amphora', 'serpent', 'sickle', 'sheaf', 'lionskin', 'owl', 'eagle'];
  for (const type of held) {
    it(type, () => {
      for (const detail of ['low', 'medium', 'high']) {
        const none = build({ h: 2, detail, pose: 'holdChest' });
        for (const side of ['holdR', 'holdL']) {
          const r = build({ h: 2, detail, pose: 'holdChest', [side]: type });
          expect(r.nan + r.unit, `${type} ${detail} ${side}`).toBe(0);
          expect(r.bad / r.tris).toBeLessThan(0.03);
          expect(r.tris).toBeGreaterThan(none.tris);
        }
      }
    });
  }
  it('a child stands beside the figure, or is carried', () => {
    sound('putto beside', { holdR: 'putto' });
    sound('putto carried', { robe: 'none', holdR: { type: 'putto', h: 0.42, at: [-0.18, 0.72, 0.13], rot: [0, -50, -60], pose: { armR: [70, 20, 30], armL: [130, 30, 20] } } });
    // carried, it is off the ground and lies across the chest: wider than it is tall
    const span = (item) => {
      const a = build({ h: 2, detail: 'high', robe: 'none', pose: 'stand', hair: 'bald' });
      const r = build({ h: 2, detail: 'high', robe: 'none', pose: 'stand', hair: 'bald', holdR: item });
      const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
      for (let v = a.g.nv; v < r.g.nv; v++) {
        for (const [q, c] of [[0, 0], [1, 1]]) {
          const p = r.g.pos[v * 3 + c];
          if (p < lo[q]) lo[q] = p;
          if (p > hi[q]) hi[q] = p;
        }
      }
      return { w: hi[0] - lo[0], h: hi[1] - lo[1], y0: lo[1] };
    };
    const beside = span('putto'), carried = span({ type: 'putto', h: 0.42, at: [-0.18, 0.72, 0.13], rot: [0, -50, -60] });
    expect(beside.y0).toBeLessThan(0.05);
    expect(beside.h).toBeGreaterThan(beside.w);
    expect(carried.y0).toBeGreaterThan(1.2);
    expect(carried.w).toBeGreaterThan(carried.h);
  });
  it('an eagle spreads its wings or folds them', () => {
    const w = (item) => {
      const r = build({ h: 2, detail: 'high', holdR: item });
      return { tris: r.tris, bad: r.bad / r.tris, width: r.hi[0] - r.lo[0] };
    };
    const open = w({ type: 'eagle', ground: true }), shut = w({ type: 'eagle', ground: true, wings: 'closed' });
    expect(open.width).toBeGreaterThan(shut.width + 0.15);
    expect(open.bad).toBeLessThan(0.025);
    expect(shut.bad).toBeLessThan(0.025);
  });
  it('the horn of plenty is cradled low or opens by the shoulder', () => {
    const top = (item) => {
      const r = build({ h: 2, detail: 'high', female: true, pose: 'abundance', sleeves: false, hair: 'bald', holdR: item });
      let y = 0;
      for (let v = 0; v < r.g.nv; v++) if (r.g.pos[v * 3] < -0.3) y = Math.max(y, r.g.pos[v * 3 + 1]);
      return y;
    };
    expect(top({ type: 'cornucopia', rise: 0.13, lean: 0.1 })).toBeLessThan(top({ type: 'cornucopia', lean: 0.1 }) - 0.1);
  });
  it('the horn of plenty is full: its harvest is carved at the high step and it stays a horn at the low one', () => {
    const n = (detail) => build({ h: 2, detail, holdR: 'cornucopia' }).tris - build({ h: 2, detail }).tris;
    expect(n('high')).toBeGreaterThan(1200);
    expect(n('low')).toBeLessThan(160);
  });
});

describe('figure kit: budgets and what the functions give back', () => {
  it('the three detail steps of the statue of the owner’s photograph', () => {
    const n = {};
    for (const detail of ['low', 'medium', 'high']) n[detail] = build({ ...ABUNDANCE, detail }).tris;
    n.mid = build({ ...ABUNDANCE, detail: 'high' }, 'mid').tris;
    n.far = build({ ...ABUNDANCE, detail: 'high' }, 'far').tris;
    console.log(`Abundance: low ${n.low}, medium ${n.medium}, high ${n.high}, mid of high ${n.mid}, far ${n.far}`);
    // a silhouette at the low step, under a thousand
    expect(n.low).toBeLessThan(1000);
    expect(n.mid).toBeLessThan(1000);
    expect(n.far).toBeLessThan(60);
    expect(n.medium).toBeLessThan(10500);
    // the dearest statue of the kit: a gown, a mantle wound round the hips and thrown over a shoulder, the horn
    // with its harvest, sandals, plumes
    expect(n.high).toBeLessThan(26500);
  });
  it('the statues built to be compared with photographs', () => {
    for (const [name, o, mat] of [['marshal', MARSHAL, M.statueBronze], ['flora', FLORA, M.statueMarble], ['saturn', SATURN, M.statueMarble]]) {
      const n = {};
      for (const detail of ['low', 'medium', 'high']) {
        const r = build({ ...o, detail }, 'near', mat);
        expect(r.nan + r.unit, name).toBe(0);
        expect(r.bad / r.tris, `${name} ${detail}`).toBeLessThan(detail === 'low' ? 0.005 : 0.025);
        expect(r.lo[1]).toBeGreaterThan(-0.03);
        n[detail] = r.tris;
      }
      // (Saturn is a group of two: the old man and the child)
      expect(n.low, name).toBeLessThan(name === 'saturn' ? 2000 : 1600);
      expect(n.high, name).toBeLessThan(26500);
      expect(build({ ...o, detail: 'high' }, 'far', mat).tris).toBeLessThan(120);
    }
  });
  it('plain figures', () => {
    const t = (o, lod) => build({ h: 2, ...o }, lod).tris;
    expect(t({ robe: 'none' })).toBeLessThan(900);
    expect(t({ robe: 'none', detail: 'medium' })).toBeLessThan(4400);
    expect(t({ robe: 'none', detail: 'high' })).toBeLessThan(11500);
    expect(t({ female: true, detail: 'medium' })).toBeLessThan(5800);
    expect(t({ female: true, detail: 'high' })).toBeLessThan(15000);
    expect(t({ robe: 'coat', detail: 'high' })).toBeLessThan(13500);
    expect(t({ robe: 'none' }, 'mid')).toBeLessThan(450);
    expect(t({ robe: 'none' }, 'far')).toBe(36);
  });
  it('every pose stands on the ground and gives back its hands and its head', () => {
    for (const pose of Object.keys(POSES)) {
      for (const detail of ['low', 'high']) {
        const g = k.geo({ lod: 'near' });
        g.mat(M.statueBronze);
        g.push().at(10, 3, -5).rotY(40);
        const out = g.figure({ h: 2.5, pose, detail, dress: pose === 'seated' ? 'frock' : 'himation', seat: pose === 'seated' });
        g.pop();
        const r = inspect(g);
        expect(r.nan + r.unit, pose).toBe(0);
        for (const key of ['handR', 'handL', 'head']) {
          expect(out[key].length).toBe(3);
          for (const v of out[key]) expect(Number.isFinite(v)).toBe(true);
        }
        // in the caller's frame: the figure's own, before the caller's transform
        expect(out.head[1]).toBeGreaterThan(pose === 'seated' ? 1.4 : 2.0);
        expect(out.head[1]).toBeLessThan(2.5);
        expect(Math.hypot(out.head[0], out.head[2])).toBeLessThan(0.7);
        expect(out.top).toBeCloseTo(2.5, 5);
        expect(r.lo[1]).toBeGreaterThan(3 - 0.04);
      }
    }
  });
  it('bronze takes the same carving', () => {
    const r = build({ h: 2, detail: 'high', dress: 'uniform', beard: 'sideburns' }, 'near', M.statueBronze);
    expect(r.nan + r.unit).toBe(0);
    expect(r.tris).toBeGreaterThan(9000);
  });
});

describe('figure kit: a gown slipped off one shoulder', () => {
  // how far out the cloth or the skin of the upper arm reaches on side `s`
  const reach = (g, s) => {
    let m = 0;
    for (let i = 0; i < g.nv; i++) {
      const x = g.pos[i * 3] * s, y = g.pos[i * 3 + 1];
      if (y > 1.36 && y < 1.56 && x > m) m = x;
    }
    return m;
  };
  it('bares that arm and keeps the other one in its sleeve', () => {
    for (const detail of ['medium', 'high']) {
      const a = build({ h: 2, female: true, detail, seed: 5 });
      const b = build({ h: 2, female: true, detail, seed: 5, robe: { bare: 'R' } });
      expect(reach(b.g, -1)).toBeLessThan(reach(a.g, -1) - 0.004);
      expect(reach(b.g, 1)).toBeCloseTo(reach(a.g, 1), 3);
      // the turned edge and its clasp are a few hundred triangles, the sleeve cap of that side is saved
      expect(Math.abs(b.tris - a.tris)).toBeLessThan(1500);
    }
    sound('slipped L', { female: true, robe: { bare: 'L' }, mantle: { wrap: 'hips' } });
    sound('exomis man', { robe: { kind: 'short', bare: 'R' }, build: 'heroic', pose: 'contrapposto' });
  });
});

describe('figure kit: a mantle pulled from the shoulder', () => {
  it('keeps its triangles and its soundness, and moves the swags of the apron', () => {
    const base = { h: 2, detail: 'high', seed: 5, robe: 'long', mantle: { wrap: 'diagonal', over: 'L' } };
    const a = build(base);
    const b = build({ ...base, mantle: { ...base.mantle, pull: 1.3 } });
    expect(b.tris).toBe(a.tris);
    let moved = 0;
    for (let i = 0; i < a.g.nv * 3; i++) if (Math.abs(a.g.pos[i] - b.g.pos[i]) > 0.005) moved++;
    expect(moved).toBeGreaterThan(200);
    sound('pulled toga', { robe: 'long', mantle: { wrap: 'toga', over: 'L', pull: 1.6 } });
    sound('pulled cloak over a uniform', { dress: 'uniform', build: 'stout', mantle: { wrap: 'diagonal', over: 'L', vol: 1.25, pull: 1.3 }, cloak: { style: 'back', to: 0.1 } });
  });
});
