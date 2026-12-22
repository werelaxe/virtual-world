import { describe, it, expect, vi } from 'vitest';
import { createKit } from '../src/world/landmark/kit/index.js';
import { BUILDS, POSES, HORSE_POSES, horse as apiHorse, reins, resOf } from '../src/world/landmark/kit/horse/api.js';
import { restOf, sectionOf, buildOf } from '../src/world/landmark/kit/horse/anatomy.js';
import { fineHorse, fineRider } from '../src/world/landmark/ext/isaac-admiralty/index.js';
import { klodtHorse, horseSection } from '../src/world/landmark/ext/nevsky/sculpt.js';

// nine poses of a 7 500-triangle horse per test: seconds on a machine shared with other builds
vi.setConfig({ testTimeout: 60000 });

const k = createKit();
const BUILD_NAMES = ['light', 'parade', 'cob'];
const POSE_NAMES = ['square', 'stand', 'brace', 'walk', 'trot', 'prance', 'levade', 'pesade', 'rear'];
const DETAILS = ['low', 'medium', 'high'];

function geo(lod = 'near') {
  const g = k.geo({ lod });
  g.mat(k.M.trim);
  return g;
}

/** Counts of what a Geo holds: triangles turned against their vertex normals, open edges with where they are. */
function inspect(g) {
  const pos = g.pos, nrm = g.nrm, idx = g.idx;
  const key = (i) => `${Math.round(pos[i * 3] * 20000)},${Math.round(pos[i * 3 + 1] * 20000)},${Math.round(pos[i * 3 + 2] * 20000)}`;
  const edges = new Map();
  let bad = 0;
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
    const ks = [key(a), key(b), key(c)];
    for (let e = 0; e < 3; e++) {
      const u = ks[e], v = ks[(e + 1) % 3];
      if (u === v) continue;
      const rev = `${v}|${u}`;
      if (edges.get(rev) > 0) edges.set(rev, edges.get(rev) - 1);
      else edges.set(`${u}|${v}`, (edges.get(`${u}|${v}`) || 0) + 1);
    }
  }
  const open = [];
  for (const [e, n] of edges) if (n) open.push(e.split('|')[0].split(',').map((v) => v / 20000));
  return { tris: g.tris, bad, open };
}

function sound(g) {
  for (let i = 0; i < g.nv * 3; i++) if (!Number.isFinite(g.pos[i])) return 'position';
  for (let i = 0; i < g.nv; i++) {
    const l = Math.hypot(g.nrm[i * 3], g.nrm[i * 3 + 1], g.nrm[i * 3 + 2]);
    if (!(Math.abs(l - 1) < 1e-3)) return 'normal';
  }
  return '';
}

const finite3 = (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);

describe('horse kit: anatomy', () => {
  it('has three builds given by proportion numbers over one table', () => {
    for (const b of BUILD_NAMES) expect(BUILDS[b]).toBeTruthy();
    const light = restOf('light'), parade = restOf('parade'), cob = restOf('cob');
    // every build is 1 high at the withers
    for (const R of [light, parade, cob]) {
      let top = 0;
      for (let z = 0.1; z < 0.4; z += 0.01) top = Math.max(top, sectionOf(R, z).top);
      expect(top).toBeGreaterThan(0.97);
      expect(top).toBeLessThan(1.03);
    }
    // the cob is the deepest and the widest through the barrel, the light horse the narrowest
    const mid = (R) => sectionOf(R, 0);
    expect(mid(cob).w).toBeGreaterThan(mid(parade).w);
    expect(mid(parade).w).toBeGreaterThan(mid(light).w);
    expect(mid(cob).bottom).toBeLessThan(mid(light).bottom);
    // aliases and numbers over a base
    expect(buildOf('heavy')).toEqual(buildOf('parade'));
    expect(buildOf('arab')).toEqual(buildOf('light'));
    expect(buildOf({ base: 'cob', legs: 1 }).legs).toBe(1);
    expect(buildOf({ base: 'cob', legs: 1 }).barrel).toBe(BUILDS.cob.barrel);
  });

  it('keeps the proportions of a horse: body about as long as it is high, legs half the height', () => {
    for (const b of BUILD_NAMES) {
      const g = geo();
      const K = g.horse({ h: 1, build: b, pose: 'square', detail: 'high' });
      const len = K.chest[2] - K.tailRoot[2];
      expect(len).toBeGreaterThan(0.85);
      expect(len).toBeLessThan(1.15);
      // the belly behind the girth hangs between 0.4 and 0.6 of the height
      expect(K.girth.bottom[1]).toBeGreaterThan(0.38);
      expect(K.girth.bottom[1]).toBeLessThan(0.62);
      // croup about level with the withers, the dip of the back below both
      expect(Math.abs(K.croup[1] - K.withers[1])).toBeLessThan(0.07);
      expect(K.seat[1]).toBeLessThan(K.withers[1]);
      expect(K.seat[1]).toBeLessThan(K.croup[1] + 0.02);
      // the poll stands above the withers, the nose in front of the chest
      expect(K.poll[1]).toBeGreaterThan(K.withers[1] + 0.1);
      expect(K.nose[2]).toBeGreaterThan(K.chest[2]);
    }
  });
});

describe('horse kit: every build, pose and level is sound', () => {
  const budget = { low: 1250, medium: 3200, high: 8600 };
  for (const b of BUILD_NAMES) {
    for (const d of DETAILS) {
      it(`${b} ${d}`, () => {
        for (const pose of POSE_NAMES) {
          const g = geo();
          const K = g.horse({ h: 3, build: b, pose, detail: d });
          expect(g.stack.length).toBe(0);
          expect(sound(g), `${pose}`).toBe('');
          const r = inspect(g);
          expect(r.tris, `${pose} triangles`).toBeLessThan(budget[d]);
          expect(r.tris).toBeGreaterThan(budget[d] * 0.3);
          // folds of skin at a bent joint may turn a few triangles over: never more than a third of a per cent
          expect(r.bad / r.tris, `${pose} turned over`).toBeLessThan(0.0035);
          // planted hooves stand on the ground, lifted ones are above it
          for (const leg of ['FL', 'FR', 'HL', 'HR']) {
            const hf = K.hoof[leg];
            expect(finite3(hf.sole) && finite3(hf.fetlock) && finite3(hf.toe)).toBe(true);
            if (hf.planted) expect(Math.abs(hf.sole[1]), `${pose} ${leg}`).toBeLessThan(0.03 * 3);
            else expect(hf.sole[1]).toBeGreaterThan(0.02 * 3);
          }
          // nothing under the ground
          let low = Infinity;
          for (let i = 0; i < g.nv; i++) low = Math.min(low, g.pos[i * 3 + 1]);
          expect(low, `${pose} lowest point`).toBeGreaterThan(-0.02 * 3);
        }
      });
    }
  }

  it('thins out by level and by detail', () => {
    const count = (lod, detail) => {
      const g = geo(lod);
      g.horse({ h: 3, detail });
      expect(sound(g)).toBe('');
      return g.tris;
    };
    const near = DETAILS.map((d) => count('near', d));
    expect(near[0]).toBeLessThan(near[1]);
    expect(near[1]).toBeLessThan(near[2]);
    // a few thousand at high, several hundred to a thousand at low
    expect(near[2]).toBeGreaterThan(5000);
    expect(near[0]).toBeLessThan(1250);
    for (const d of DETAILS) {
      const mid = count('mid', d), far = count('far', d);
      expect(mid).toBeLessThan(count('near', d) * 0.45);
      expect(mid).toBeLessThan(1100);
      expect(far).toBeLessThanOrEqual(80);
      expect(far).toBeGreaterThan(0);
    }
    expect(resOf(geo('far'), 'high')).toBe(-1);
    expect(resOf(geo('near'), 'full')).toBe(3);
  });

  it('has no gap between the body and the legs', () => {
    for (const d of DETAILS) {
      for (const pose of ['square', 'walk', 'rear']) {
        const g = geo();
        const K = g.horse({ h: 1, pose, detail: d, mane: false, tail: false });
        const r = inspect(g);
        // the only open rims are those of the small pieces set on the head (eyes, nostrils, ears)
        for (const p of r.open) {
          const dHead = Math.hypot(p[0] - K.forehead[0], p[1] - K.forehead[1], p[2] - K.forehead[2]);
          expect(dHead, `${d} ${pose} open edge at ${p.map((v) => v.toFixed(2))}`).toBeLessThan(0.45);
        }
        expect(r.open.length).toBeLessThan(80);
      }
    }
  });

  it('is deterministic', () => {
    const make = () => {
      const g = geo();
      g.horse({ h: 2.4, pose: 'rear', detail: 'high', tack: true, seed: 5 });
      return g;
    };
    const a = make(), b = make();
    expect(a.nv).toBe(b.nv);
    expect(a.ni).toBe(b.ni);
    for (let i = 0; i < a.nv * 3; i += 7) expect(a.pos[i]).toBe(b.pos[i]);
  });

  it('scales with h and follows the frame', () => {
    const g = geo();
    g.push().at(10, 5, -3);
    const K = g.horse({ h: 2, pose: 'square', detail: 'low' });
    g.pop();
    let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < g.nv; i++) for (let c = 0; c < 3; c++) {
      lo[c] = Math.min(lo[c], g.pos[i * 3 + c]);
      hi[c] = Math.max(hi[c], g.pos[i * 3 + c]);
    }
    expect(lo[1]).toBeGreaterThan(4.95);
    expect(hi[1]).toBeGreaterThan(5 + 2 * 1.2);
    expect(hi[1]).toBeLessThan(5 + 2 * 1.5);
    expect((lo[0] + hi[0]) / 2).toBeCloseTo(10, 1);
    // key points are in the caller's frame (the frame current at the call)
    expect(K.withers[1]).toBeCloseTo(2, 1);
    expect(K.h).toBe(2);
  });
});

describe('horse kit: poses', () => {
  it('names the poses a monument needs', () => {
    for (const p of POSE_NAMES) expect(POSES[p], p).toBeTruthy();
  });

  it('rears on its hind legs and can rest on its tail', () => {
    const g = geo();
    const K = g.horse({ h: 1, pose: 'rear', detail: 'high', tail: 'ground' });
    expect(K.pitch).toBeGreaterThan(30);
    expect(K.hoof.HL.planted && K.hoof.HR.planted).toBe(true);
    expect(K.hoof.FL.planted || K.hoof.FR.planted).toBe(false);
    expect(K.hoof.FL.sole[1]).toBeGreaterThan(0.6);
    expect(K.poll[1]).toBeGreaterThan(1.4);
    // the tail reaches the ground behind the hind hooves: the third support
    expect(K.tail.end[1]).toBeLessThan(0.08);
    expect(K.tail.end[2]).toBeLessThan(Math.min(K.hoof.HL.sole[2], K.hoof.HR.sole[2]));
  });

  it('walks with one foreleg raised and three hooves down', () => {
    const g = geo();
    const K = g.horse({ h: 1, pose: 'walk', detail: 'medium' });
    const down = ['FL', 'FR', 'HL', 'HR'].filter((l) => K.hoof[l].planted);
    expect(down.length).toBe(3);
    expect(K.hoof.FL.planted).toBe(false);
    expect(K.hoof.FL.sole[1]).toBeGreaterThan(0.05);
  });

  it('takes free joint angles, a neck arch, a head turn, an open mouth and laid-back ears', () => {
    const base = geo();
    const K0 = base.horse({ h: 1, pose: 'stand', detail: 'high' });
    const g = geo();
    const K = g.horse({ h: 1, pose: { base: 'stand', FR: [60, -50, 20], neck: 14, arch: 20, turn: 30 }, mouth: 16, ears: -1, detail: 'high' });
    expect(sound(g)).toBe('');
    expect(K.hoof.FR.planted).toBe(false);
    expect(K.hoof.FR.sole[1]).toBeGreaterThan(0.1);
    // the head turned to the horse's left (+x)
    expect(K.nose[0]).toBeGreaterThan(0.1);
    expect(Math.abs(K0.nose[0])).toBeLessThan(1e-6);
    // an open mouth cuts a real opening: more triangles than a closed one
    expect(g.tris).toBeGreaterThan(base.tris);
    // a pose given beside its name
    const g2 = geo();
    const K2 = g2.horse({ h: 1, pose: 'rear', turn: -25, detail: 'low' });
    expect(K2.nose[0]).toBeLessThan(-0.05);
  });

  it('stands a planted hoof on a given support', () => {
    const g = geo();
    const K = g.horse({ h: 1, pose: { base: 'stand', FL: { z: 0.45, y: 0.12, support: true } }, detail: 'medium' });
    expect(K.hoof.FL.planted).toBe(true);
    expect(K.hoof.FL.sole[1]).toBeCloseTo(0.12, 1);
    expect(K.hoof.FR.sole[1]).toBeLessThan(0.03);
  });

  it('reads the old pose table and old leg pairs', () => {
    expect(Object.keys(HORSE_POSES).sort()).toEqual(['prance', 'rear', 'stand', 'trot', 'walk']);
    expect(k.HORSE_POSES).toBe(HORSE_POSES);
    for (const name of Object.keys(HORSE_POSES)) {
      const a = geo(), b = geo();
      a.horse({ h: 2, pose: name });
      b.horse({ h: 2, pose: HORSE_POSES[name] });
      // an entry of the old table is the carved pose of that name
      expect(b.tris).toBe(a.tris);
      for (let i = 0; i < a.nv * 3; i += 11) expect(b.pos[i]).toBeCloseTo(a.pos[i], 6);
      // mirrored, as the quadriga passes it
      const P = HORSE_POSES[name];
      const m = geo();
      const K = m.horse({ h: 2, pose: { ...P, FL: P.FR, FR: P.FL, HL: P.HR, HR: P.HL } });
      expect(sound(m)).toBe('');
      expect(Math.abs(K.pitch - (P.pitch || 0))).toBeLessThan(4);
    }
    // any other old pose: `[upper, lower]` degrees for each leg
    const g = geo();
    const K = g.horse({ h: 2, pose: { pitch: 30, FL: [60, -100], FR: [40, -80], HL: [12, -16], HR: [-2, 0], neck: 12 } });
    expect(sound(g)).toBe('');
    expect(K.pitch).toBeCloseTo(30, 0);
    expect(K.hoof.FL.planted).toBe(false);
    expect(K.hoof.HL.planted && K.hoof.HR.planted).toBe(true);
  });
});

describe('horse kit: key points', () => {
  it('returns what a rider, a groom and a chariot need', () => {
    const g = geo();
    const K = g.horse({ h: 2, pose: 'prance', detail: 'high', tack: true });
    for (const n of ['seat', 'saddle', 'withers', 'croup', 'tailRoot', 'chest', 'poll', 'head', 'forehead', 'nose', 'mouth', 'chin', 'throat', 'headDir', 'headUp', 'headSide', 'backDir', 'up']) {
      expect(finite3(K[n]), n).toBe(true);
    }
    expect(K.h).toBe(2);
    expect(K.pitch).toBeGreaterThan(10);
    // the old names of the kit's horse
    expect(K.saddle).toEqual(K.seat);
    expect(K.head).toEqual(K.poll);
    // the bit rings and the eyes: left (+x) then right
    for (const n of ['bit', 'eyes', 'shoulders']) {
      expect(K[n].length).toBe(2);
      expect(finite3(K[n][0]) && finite3(K[n][1])).toBe(true);
      expect(K[n][0][0]).toBeGreaterThan(K[n][1][0]);
    }
    for (const n of ['top', 'bottom', 'left', 'right']) expect(finite3(K.girth[n]), `girth.${n}`).toBe(true);
    expect(K.girth.top[1]).toBeGreaterThan(K.girth.bottom[1]);
    expect(K.girth.left[0]).toBeGreaterThan(K.girth.right[0]);
    expect(finite3(K.tail.root) && finite3(K.tail.end)).toBe(true);
    expect(K.seatWidth).toBeGreaterThan(0.2);
    // unit directions
    for (const n of ['headDir', 'headUp', 'headSide', 'backDir', 'up']) expect(Math.hypot(...K[n])).toBeCloseTo(1, 3);
    // points of the body and of the head by their own coordinates
    expect(finite3(K.body(0, 0.8, 0))).toBe(true);
    expect(finite3(K.headPoint(0.5, 0, 0))).toBe(true);
    expect(finite3(K.surface(7.7, 0.5))).toBe(true);
    const s = K.section(0);
    expect(s.top).toBeGreaterThan(s.bottom);
  });

  it('gives the far level the same key points', () => {
    const a = geo('near'), b = geo('far');
    const Ka = a.horse({ h: 2, pose: 'rear' }), Kb = b.horse({ h: 2, pose: 'rear' });
    for (const n of ['seat', 'poll', 'withers', 'tailRoot']) for (let c = 0; c < 3; c++) expect(Kb[n][c]).toBeCloseTo(Ka[n][c], 6);
    for (let c = 0; c < 3; c++) expect(Kb.bit[0][c]).toBeCloseTo(Ka.bit[0][c], 6);
  });
});

describe('horse kit: hair and tack', () => {
  const tris = (o, lod = 'near') => {
    const g = geo(lod);
    g.horse({ h: 2, detail: 'high', ...o });
    expect(sound(g)).toBe('');
    return g.tris;
  };

  it('draws mane and tail in their styles, or leaves them out', () => {
    const bare = tris({ mane: false, tail: false });
    expect(tris({})).toBeGreaterThan(bare + 300);
    for (const mane of ['fall', 'fly', 'short']) expect(tris({ mane, tail: false }), mane).toBeGreaterThan(bare + 100);
    for (const tail of ['hang', 'stream', 'ground', 'dock']) expect(tris({ mane: false, tail }), tail).toBeGreaterThan(bare + 60);
    expect(tris({ mane: { style: 'fall', side: 1, len: 0.3 }, tail: { style: 'hang', lift: 20, swing: 10 } })).toBeGreaterThan(bare + 300);
    // a streaming tail is carried above a hanging one
    const end = (tail) => {
      const g = geo();
      return g.horse({ h: 1, tail }).tail.end;
    };
    expect(end('stream')[1]).toBeGreaterThan(end('hang')[1] + 0.2);
    expect(end('dock')[2]).toBeGreaterThan(end('stream')[2]);
  });

  it('adds tack piece by piece', () => {
    const none = tris({});
    const bridle = tris({ tack: 'bridle' });
    const cloth = tris({ tack: 'cloth' });
    const full = tris({ tack: 'bridle cloth saddle girth shoes breast' });
    expect(bridle).toBeGreaterThan(none);
    expect(cloth).toBeGreaterThan(none);
    expect(full).toBeGreaterThan(bridle + cloth - none);
    expect(tris({ tack: true })).toBeGreaterThan(none);
    expect(tris({ tack: { cloth: { kind: 'shabrack' }, girth: true } })).toBeGreaterThan(none);
    expect(tris({ tack: { cloth: { kind: 'skin' } } })).toBeGreaterThan(none);
    // the saddle lifts the seat
    const seat = (tack) => {
      const g = geo();
      return g.horse({ h: 1, tack }).seat[1];
    };
    expect(seat('cloth saddle')).toBeGreaterThan(seat(false) + 0.02);
    // tack is cheap at the low level and absent from the far one
    expect(tris({ tack: true, detail: 'low' })).toBeLessThan(1500);
    expect(tris({ tack: true }, 'far')).toBeLessThanOrEqual(80);
  });

  it('runs reins from the bit to a hand', () => {
    const g = geo();
    const K = g.horse({ h: 2, tack: { bridle: { reins: false } }, detail: 'high' });
    const t0 = g.tris;
    reins(g, K, [0.1, 2.5, 0.3]);
    expect(g.tris).toBeGreaterThan(t0);
    expect(sound(g)).toBe('');
    const g2 = geo();
    const K2 = g2.horse({ h: 2, tack: { bridle: { reins: false } }, detail: 'high' });
    const t2 = g2.tris;
    reins(g2, K2, [[0.2, 2.5, 0.3], [-0.2, 2.5, 0.3]]);
    expect(g2.tris).toBeGreaterThan(t2);
    expect(sound(g2)).toBe('');
  });
});

describe('horse kit: the rider sits on the back', () => {
  it('seats the figure on the seat with a leg down each side', () => {
    for (const b of BUILD_NAMES) {
      const g = geo();
      const r = g.rider({ h: 2, build: b, detail: 'medium' });
      expect(sound(g)).toBe('');
      expect(Object.keys(r).sort()).toEqual(['horse', 'rider']);
      const K = r.horse, F = r.rider;
      expect(finite3(F.handR) && finite3(F.handL) && finite3(F.head)).toBe(true);
      expect(Number.isFinite(F.top)).toBe(true);
      // the head stands over the seat by a seated trunk, not a standing figure and not a floating one
      const up = F.head[1] - K.seat[1];
      const fh = F.top - K.seat[1];
      expect(up).toBeGreaterThan(0.35 * 2);
      expect(up).toBeLessThan(0.62 * 2);
      expect(fh).toBeLessThan(0.7 * 2);
      // the hands in front of the body, one each side
      expect(F.handL[0]).toBeGreaterThan(F.handR[0]);
      expect(Math.abs(F.head[0])).toBeLessThan(0.05);
      expect(Math.abs(F.head[2] - K.seat[2])).toBeLessThan(0.35 * 2);
    }
  });

  it('keeps the old call and levels', () => {
    for (const pose of ['stand', 'walk', 'rear', HORSE_POSES.rear]) {
      const counts = ['near', 'mid', 'far'].map((lod) => {
        const g = geo(lod);
        const r = g.rider({ h: 2.6, pose, rider: { sex: 'm', arm: 'point' }, cloak: true });
        expect(sound(g)).toBe('');
        expect(finite3(r.horse.seat)).toBe(true);
        return g.tris;
      });
      expect(counts[1]).toBeLessThan(counts[0]);
      expect(counts[2]).toBeLessThan(counts[1]);
      expect(counts[2]).toBeLessThan(200);
    }
  });

  it('leans the rider back on a rearing horse', () => {
    const a = geo(), b = geo();
    const s = a.rider({ h: 2, pose: 'stand' }), r = b.rider({ h: 2, pose: 'rear' });
    expect(r.horse.pitch).toBeGreaterThan(30);
    expect(r.rider.head[1]).toBeGreaterThan(s.rider.head[1]);
    // still over the seat: the head is not left behind where the standing horse had it
    expect(Math.abs(r.rider.head[2] - r.horse.seat[2])).toBeLessThan(0.45 * 2);
  });
});

describe('horse kit: the wrappers of the two extensions', () => {
  it('fineHorse and fineRider draw the carved horse at full detail', () => {
    const g = geo(), g0 = geo();
    fineHorse(g, { h: 3, pose: 'rear' });
    g0.horse({ h: 3, pose: 'rear', detail: 'high' });
    expect(g.tris).toBe(g0.tris);
    expect(sound(g)).toBe('');
    const r = geo();
    fineRider(r, { h: 3, pose: 'rear', rider: { sex: 'm' } });
    expect(sound(r)).toBe('');
    expect(r.tris).toBeGreaterThan(g.tris);
    const m = geo('mid');
    fineHorse(m, { h: 3, pose: 'rear' });
    expect(m.tris).toBeLessThan(g.tris * 0.3);
  });

  it('klodtHorse keeps its pose numbers and its key points', () => {
    const pose = { pitch: 44, drop: 0.07, FL: [108, -128, 40], FR: [86, -112, 36], HL: [-0.22, -20], HR: [-0.38, -14], neck: 74, arch: 0.02, turn: 18, head: 92, ears: -0.6, mouth: 24, tail: { ground: true, swing: 10 } };
    for (const lod of ['near', 'mid', 'far']) {
      const g = geo(lod);
      const K = klodtHorse(g, { h: 2.2, pose, seed: 3 });
      expect(sound(g)).toBe('');
      for (const n of ['mouth', 'poll', 'nose', 'withers', 'back', 'hoofL', 'hoofR', 'headDir', 'headSide', 'headUp']) expect(finite3(K[n]), `${lod} ${n}`).toBe(true);
      expect(K.bit.length).toBe(2);
      expect(finite3(K.bit[0]) && finite3(K.bit[1])).toBe(true);
      expect(Number.isFinite(K.headLen)).toBe(true);
      expect(finite3(K.body(0, 0.8, 0))).toBe(true);
      expect(K.horse.pitch).toBeCloseTo(44, 0);
      // rearing: the poll high, the fore hooves in the air, the hind ones on the ground
      expect(K.poll[1]).toBeGreaterThan(2.2 * 1.3);
      expect(K.hoofL[1]).toBeGreaterThan(2.2 * 0.5);
      expect(K.horse.hoof.HL.planted && K.horse.hoof.HR.planted).toBe(true);
      if (lod === 'near') expect(g.tris).toBeGreaterThan(5000);
      if (lod === 'far') expect(g.tris).toBeLessThanOrEqual(80);
    }
    // a led horse on four legs
    const g = geo();
    const K = klodtHorse(g, { h: 2.2, pose: { pitch: 14, drop: 0.01, FL: [62, -84, 30], FR: [12, -10, 28], HL: [-0.3, -2], HR: [-0.44, 4], neck: 36, arch: 0.07, turn: 24, head: 18, ears: 0.2, mouth: 12, tail: { ground: false, lift: -10, swing: 8 } } });
    expect(sound(g)).toBe('');
    expect(K.horse.hoof.FR.planted).toBe(true);
    expect(K.horse.hoof.FL.planted).toBe(false);
  });

  it('horseSection gives the section of the barrel', () => {
    const s = horseSection(0);
    for (const n of ['y', 'hh', 'w', 'top', 'bottom']) expect(Number.isFinite(s[n]), n).toBe(true);
    expect(s.top).toBeCloseTo(s.y + s.hh, 6);
    expect(s.bottom).toBeCloseTo(s.y - s.hh, 6);
    expect(s.w).toBeGreaterThan(0.1);
    expect(s.w).toBeLessThan(0.25);
  });

  it('the api module and the kit draw the same horse', () => {
    const a = geo(), b = geo();
    apiHorse(a, { h: 2, pose: 'walk' });
    b.horse({ h: 2, pose: 'walk' });
    expect(a.tris).toBe(b.tris);
  });
});
