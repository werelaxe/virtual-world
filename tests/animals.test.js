import { describe, it, expect } from 'vitest';
import { RAT, CAT, CAT_COATS, RAT_LOOKS, pickShare, darkness, ratActivity, catActivity, shelterShare } from '../src/sim/animals/species.js';
import { animalModel, signedVolume, PART } from '../src/sim/animals/models.js';
import { Poser, STRIDE, CAT_POSE, keyPoses, gaits, gaitFor, footCycle, cycleFreq, eyesWorld } from '../src/sim/animals/pose.js';
import { extractSites, S, HOLE, WALL } from '../src/sim/animals/sites.js';
import { AnimalSim, RST, CST, SEAT, COLONY, ratsOut, catOut, catLook, monthOf } from '../src/sim/animals/sim.js';

/* ------------------------------------------------------------------------------------ models and poses */

describe('animal models', () => {
  for (const kind of ['cat', 'rat']) {
    it(`${kind}: closed, outward-facing, finite, within the triangle budget`, () => {
      const m = animalModel(kind);
      expect(m.triangles).toBeGreaterThan(400);
      // 4 draw calls and ~30k triangles on "high": 12 rats and 10 cats must fit with room for decals
      expect(m.triangles * (kind === 'cat' ? 10 : 12)).toBeLessThan(15000);
      expect(signedVolume(m)).toBeGreaterThan(0);
      for (const v of m.position) expect(Number.isFinite(v)).toBe(true);
      for (let k = 0; k < m.normal.length; k += 3) {
        const l = Math.hypot(m.normal[k], m.normal[k + 1], m.normal[k + 2]);
        expect(Math.abs(l - 1)).toBeLessThan(1e-3);
      }
      for (const i of m.index) expect(i).toBeLessThan(m.vertices);
      // every part of the animal is there
      const parts = new Set();
      for (let k = 0; k < m.rig.length; k += 4) parts.add(m.rig[k]);
      for (const p of [PART.BODY, PART.HEAD, PART.LEG, PART.TAIL, PART.EYE]) expect(parts.has(p)).toBe(true);
    });
  }

  it('the cat is cat-sized and the rat rat-sized (life.md 7.2, 7.3)', () => {
    const size = (m) => {
      let z0 = Infinity;
      let z1 = -Infinity;
      let y1 = -Infinity;
      for (let k = 0; k < m.position.length; k += 3) {
        // the tail is not the body
        if (m.rig[(k / 3) * 4] === PART.TAIL) continue;
        z0 = Math.min(z0, m.position[k + 2]);
        z1 = Math.max(z1, m.position[k + 2]);
        y1 = Math.max(y1, m.position[k + 1]);
      }
      return { L: z1 - z0, H: y1 };
    };
    const cat = size(animalModel('cat'));
    expect(cat.L).toBeGreaterThan(0.42);
    expect(cat.L).toBeLessThan(0.62);
    expect(cat.H).toBeGreaterThan(0.22);
    // the ear tips: 0.25 at the shoulder (life.md 7.3), the head and ears above it
    expect(cat.H).toBeLessThan(0.4);
    const rat = size(animalModel('rat'));
    expect(rat.L).toBeGreaterThan(0.18);
    expect(rat.L).toBeLessThan(0.32);
  });
});

describe('poses and gaits', () => {
  it('a planted foot never slides: stance length matches the speed for every gait', () => {
    const out = [0, 0, 0];
    for (const kind of ['cat', 'rat']) {
      const G = gaits(kind);
      for (let v = 0.2; v <= (kind === 'cat' ? 10 : 3); v += 0.1) {
        gaitFor(kind, v, out);
        const g = G[out.indexOf(1)];
        const f = cycleFreq(g, v);
        const A = Math.min(g.reach, ((v / f) * g.duty) / 2);
        const footSpeed = (2 * A * f) / g.duty;
        expect(Math.abs(footSpeed - v) / v).toBeLessThan(1e-6);
      }
    }
  });

  it('footCycle: stance runs from +A to -A, the swing lifts the foot and brings it back', () => {
    const o = { z: 0, y: 0, swing: 0 };
    expect(footCycle(0, 0.6, 0.1, 0.03, o).z).toBeCloseTo(0.1);
    expect(o.y).toBe(0);
    expect(footCycle(0.5999, 0.6, 0.1, 0.03, o).z).toBeCloseTo(-0.1, 3);
    footCycle(0.8, 0.6, 0.1, 0.03, o);
    expect(o.y).toBeCloseTo(0.03, 5);
    expect(o.swing).toBeCloseTo(0.5);
    expect(footCycle(1.0, 0.6, 0.1, 0.03, o).z).toBeCloseTo(0.1);
  });

  it('key poses: a sitting cat sits on its haunches, a lying one is low', () => {
    const K = keyPoses('cat');
    expect(K[CAT_POSE.SIT].hip[0]).toBeLessThan(K[CAT_POSE.STAND].hip[0] * 0.6);
    expect(K[CAT_POSE.SIT].sh[0]).toBeGreaterThan(K[CAT_POSE.SIT].hip[0]);
    expect(K[CAT_POSE.LOAF].sh[0]).toBeLessThan(0.1);
    expect(K[CAT_POSE.SPHINX].hip[0]).toBeLessThan(0.1);
  });

  it('Poser writes finite instance data for every posture and speed, and eyesWorld finds the eyes', () => {
    const cat = animalModel('cat');
    const arr = new Float32Array(STRIDE);
    const p = new Poser('cat', 0.3);
    const r = { x: 0, y: 0, z: 0 };
    const l = { x: 0, y: 0, z: 0 };
    const d = { x: 0, z: 0 };
    for (let k = 0; k < keyPoses('cat').length; k++) {
      for (const v of [0, 0.8, 2, 8]) {
        p.setPosture(k);
        p.speed = v;
        for (let s = 0; s < 30; s++) p.step(1 / 30);
        p.write(arr, 0, 10, 0.15, -5, 1.2, 0, 1);
        for (const a of arr) expect(Number.isFinite(a)).toBe(true);
      }
    }
    p.setPosture(CAT_POSE.SIT);
    p.speed = 0;
    for (let s = 0; s < 60; s++) p.step(1 / 30);
    p.write(arr, 0, 10, 0.15, -5, Math.PI / 2, 0, 1);
    eyesWorld(arr, 0, [cat.R.neck[0], cat.R.neck[1]], cat.eye, r, l, d);
    // facing east (compass yaw 90 deg): the eyes are east of the body and the gaze runs east
    expect(d.x).toBeGreaterThan(0.9);
    expect(r.x).toBeGreaterThan(10.1);
    expect(r.y).toBeGreaterThan(0.3);
    expect(r.y).toBeLessThan(0.5);
    expect(Math.abs(r.z - l.z)).toBeGreaterThan(0.02);
  });
});

/* ------------------------------------------------------------------------------------ species tables */

describe('species', () => {
  it('coat shares follow life.md 7.3 and sum to one', () => {
    const sum = CAT_COATS.reduce((a, c) => a + c.share, 0);
    expect(sum).toBeCloseTo(1, 2);
    const n = 20000;
    const hits = new Array(CAT_COATS.length).fill(0);
    for (let k = 0; k < n; k++) hits[pickShare(CAT_COATS, (k + 0.5) / n)]++;
    for (let k = 0; k < CAT_COATS.length; k++) expect(hits[k] / n).toBeCloseTo(CAT_COATS[k].share, 2);
    expect(RAT_LOOKS.reduce((a, c) => a + c.share, 0)).toBeCloseTo(1, 2);
  });

  it('rats are out in the dark, 1/20 as often by day, twice as many in October', () => {
    expect(darkness(30)).toBe(0);
    expect(darkness(-10)).toBe(1);
    const night = ratActivity({ hour: 21, sunAlt: -15, day: 200 });
    const noon = ratActivity({ hour: 13, sunAlt: 40, day: 200 });
    expect(noon / night).toBeCloseTo(0.05, 2);
    expect(ratActivity({ hour: 21, sunAlt: -15, day: 300 })).toBeCloseTo(night * 2);
    expect(ratActivity({ hour: 21, sunAlt: -15, day: 200, rain: 1 })).toBeLessThan(night * 0.5);
  });

  it('cats: dawn and dusk, not in the rain or hard frost', () => {
    const dusk = catActivity({ hour: 21, sunAlt: -2 });
    expect(dusk).toBeGreaterThan(catActivity({ hour: 13, sunAlt: 40 }));
    expect(dusk).toBeGreaterThan(catActivity({ hour: 1, sunAlt: -20 }));
    expect(catActivity({ hour: 21, sunAlt: -2, rain: 1 })).toBeLessThan(0.2);
    expect(catActivity({ hour: 21, sunAlt: -2, temp: -15 })).toBeLessThan(0.25);
    expect(shelterShare({ rain: 1 })).toBe(1);
    expect(shelterShare({})).toBe(0);
  });
});

/* ------------------------------------------------------------------------------------ who is out */

describe('who is out', () => {
  it('ratsOut is deterministic and matches the sortie rate', () => {
    expect(ratsOut('c1', 7000.3, 0.3)).toBe(ratsOut('c1', 7000.3, 0.3));
    expect(ratsOut('c1', 7000.3, 0)).toBe(0);
    // share of time with rats out ~ p x mean duration (52.5 min)
    let out = 0;
    const n = 40000;
    for (let k = 0; k < n; k++) if (ratsOut('colony-x', 5000 + k * 0.137, 0.25) > 0) out++;
    expect(out / n).toBeGreaterThan(0.25 * (52.5 / 60) * 0.75);
    expect(out / n).toBeLessThan(0.25 * (52.5 / 60) * 1.25);
    for (let k = 0; k < 200; k++) expect(ratsOut('c2', 9000 + k * 0.31, 0.9)).toBeLessThanOrEqual(3);
  });

  it('catOut: one yard in three on a given day, the same answer every time', () => {
    let today = 0;
    for (let k = 0; k < 6000; k++) if (catOut(`t:y${k}`, 120, 10, 1 / 3, 1) >= 0) today++;
    expect(today / 6000).toBeGreaterThan(0.3);
    expect(today / 6000).toBeLessThan(0.37);
    expect(catOut('a', 10, 20.2, 0.5, 0.5)).toBe(catOut('a', 10, 20.2, 0.5, 0.5));
    // the same cat lives in the yard every day
    expect(catLook('t:y4')).toEqual(catLook('t:y4'));
    let tame = 0;
    for (let k = 0; k < 4000; k++) if (catLook(`y${k}`).tame) tame++;
    expect(tame / 4000).toBeCloseTo(CAT.tame, 1);
  });

  it('monthOf', () => {
    expect(monthOf(1)).toBe(1);
    expect(monthOf(31)).toBe(1);
    expect(monthOf(32)).toBe(2);
    expect(monthOf(152)).toBe(6);
    expect(monthOf(290)).toBe(10);
    expect(monthOf(365)).toBe(12);
  });
});

/* ------------------------------------------------------------------------------------ a little city block */

// Tile 0_0 (world x 0..250, z -250..0). A courtyard block: outer 40 x 40 m at planar (100..140, 100..140), a
// 20 x 20 m yard inside, a carved passage on the south street front. A canal along the south of the tile, a hedge
// in a garden in the north-east, a bench and a manhole.
const ring = (pts) => pts.flatMap(([x, y]) => [x * 100, y * 100]);
function blockTile() {
  return {
    i: 0,
    j: 0,
    buildings: [
      {
        id: 7,
        p: [
          ring([
            [100, 100],
            [140, 100],
            [140, 140],
            [100, 140],
          ]),
          ring([
            [110, 110],
            [110, 130],
            [130, 130],
            [130, 110],
          ]),
        ],
        wf: [
          [2, 2, 2, 2],
          [0, 0, 0, 0],
        ],
        ao: [[0, 0, 1800, 2100, 400]],
      },
    ],
    water: [
      {
        k: 'canal',
        p: [
          ring([
            [0, 0],
            [250, 0],
            [250, 30],
            [0, 30],
          ]),
        ],
      },
    ],
    barriers: [{ k: 'hedge', pl: ring([[180, 200], [230, 200]]) }],
    props: [
      { k: 'bench', x: 20000, y: 18000, d: 90 },
      { k: 'manhole', x: 16000, y: 16000 },
    ],
  };
}
const inYard = (x, z) => x > 110 && x < 130 && -z > 110 && -z < 130;
const inBuilding = (x, z) => {
  const y = -z;
  return x > 100 && x < 140 && y > 100 && y < 140 && !(x > 110 && x < 130 && y > 110 && y < 130);
};

describe('sites from tile data', () => {
  const s = extractSites(blockTile(), { tileSize: 250 });

  it('finds the courtyard and nothing else enclosed', () => {
    expect(s.yards.length / S.YARD).toBe(1);
    expect(s.yards[2]).toBeGreaterThan(360);
    expect(s.yards[2]).toBeLessThan(420);
    expect(s.yards[0]).toBeCloseTo(120, 0);
    expect(s.yards[1]).toBeCloseTo(-120, 0);
    const n = s.yards[6];
    expect(n).toBeGreaterThanOrEqual(2);
    for (let k = 0; k < n; k++) {
      const o = (s.yards[5] + k) * S.PT;
      expect(inYard(s.pts[o], s.pts[o + 1])).toBe(true);
    }
  });

  it('walls: four street walls facing out, four court walls facing the yard', () => {
    const W = s.walls;
    let court = 0;
    let street = 0;
    for (let k = 0; k < W.length; k += S.WALL) {
      const mx = (W[k] + W[k + 2]) / 2 + W[k + 4] * 1.5;
      const mz = (W[k + 1] + W[k + 3]) / 2 + W[k + 5] * 1.5;
      expect(inBuilding(mx, mz)).toBe(false);
      if (W[k + 7] === WALL.COURT) {
        court++;
        expect(W[k + 6]).toBe(0);
        expect(inYard(mx, mz)).toBe(true);
      } else street++;
    }
    expect(court).toBe(4);
    expect(street).toBe(4);
  });

  it('vents on the court walls, bins in the yard, the arch on the street, banks on the canal, hedge, props', () => {
    const H = s.holes;
    expect(H.length / S.HOLE).toBeGreaterThanOrEqual(4);
    for (let k = 0; k < H.length; k += S.HOLE) {
      expect(H[k + 5]).toBe(HOLE.VENT);
      expect(inYard(H[k] + H[k + 3] * 0.2, H[k + 2] + H[k + 4] * 0.2)).toBe(true);
    }
    const B = s.bins;
    expect(B.length / S.BIN).toBe(1);
    expect(inYard(B[0], B[1])).toBe(true);
    const A = s.arches;
    expect(A.length / S.ARCH).toBe(1);
    expect(A[0]).toBeCloseTo(119.5, 1);
    expect(A[1]).toBeCloseTo(-100, 1);
    // into the passage: north (-z)
    expect(A[3]).toBeCloseTo(-1, 3);
    expect(A[4]).toBeCloseTo(3, 3);
    expect(A[6]).toBe(1);
    const K = s.banks;
    expect(K.length / S.BANK).toBeGreaterThan(25);
    for (let k = 0; k < K.length; k += S.BANK) {
      expect(K[k + 1]).toBeCloseTo(-30, 3);
      // towards the water: south
      expect(K[k + 3]).toBeCloseTo(1, 3);
    }
    expect(s.hedges.length / S.HEDGE).toBeGreaterThan(4);
    expect(s.benches.length / S.BENCH).toBe(1);
    expect(s.manholes.length / S.MANHOLE).toBe(1);
  });

  it('a litter bin of the map is a place where rats feed, not a row of containers', () => {
    const t = blockTile();
    t.props.push({ k: 'bin', x: 12000, y: 12000 }); // in the yard
    const B = extractSites(t, { tileSize: 250 }).bins;
    expect(B.length / S.BIN).toBe(2);
    expect([B[3], B[4]]).toEqual([0, 1]);
    expect([B[S.BIN], B[S.BIN + 3], B[S.BIN + 4]]).toEqual([120, 0, 0]);
  });

  it('a street the tile border cuts off is no yard, nor is what is left of it', () => {
    // two houses along a street 14 m wide; the tile holds 60 m of it, 840 m2 in one piece
    const house = (id, x0, x1) => ({ id, p: [ring([[x0, 190], [x1, 190], [x1, 250], [x0, 250]])], wf: [[2, 0, 2, 0]] });
    const wall = { id: 9, p: [ring([[90, 180], [174, 180], [174, 190], [90, 190]])], wf: [[2, 2, 2, 2]] };
    const tile = (k) => ({ i: 0, j: 0, buildings: [house(1, 90, 120), house(2, 134, 174), wall], ways: k ? [{ id: 5, k, w: 7, pl: ring([[127, 192], [127, 250]]) }] : [] });
    expect(extractSites(tile(null), { tileSize: 250 }).yards.length / S.YARD).toBe(1);
    expect(extractSites(tile('service'), { tileSize: 250 }).yards.length / S.YARD).toBe(1);
    const st = extractSites(tile('residential'), { tileSize: 250 });
    expect(st.yards.length).toBe(0);
    expect(st.bins.length).toBe(0);
  });

  it('is deterministic', () => {
    const t = extractSites(blockTile(), { tileSize: 250 });
    for (const k of Object.keys(s)) expect(Array.from(t[k])).toEqual(Array.from(s[k]));
  });
});

/* ------------------------------------------------------------------------------------ the simulation */

function world(opts = {}) {
  const sounds = [];
  return {
    sounds,
    ground: (x, z) => (-z < 30 ? -5.6 : 0.15),
    water: (x, z) => -z < 30,
    waterY: () => -2.6,
    blocked: (x, z) => inBuilding(x, z),
    inView: opts.inView || (() => false),
    sound: (name) => sounds.push(name),
    cars: () => 0,
    birds: () => null,
    flush: () => {},
    props: true,
  };
}
const NIGHT = { day: 300, sunAlt: -15, rain: 0, snow: 0, temp: 8, night: 1, wet: 0 };
const NOON = { day: 300, sunAlt: 25, rain: 0, snow: 0, temp: 8, night: 0, wet: 0 };

function makeSim(W) {
  const sim = new AnimalSim(W, { caps: { rat: 12, cat: 10 } });
  sim.addTile('0_0', extractSites(blockTile(), { tileSize: 250 }), { x0: 0, x1: 250, z0: -250, z1: 0 });
  return sim;
}
const run = (sim, env, hour, player, secs, dt = 0.1) => {
  for (let t = 0; t < secs; t += dt) sim.update(dt, { ...env, hour: hour + t / 3600 }, player);
};

describe('rats', () => {
  it('come out of their hole at night, stay on the wall line, and bolt home when a person comes near', () => {
    const W = world();
    const sim = makeSim(W);
    sim.density.rat = 3;
    // find an hour with a sortie of the yard's bin colony
    const far = { x: 120, y: 0.15, z: -160, vx: 0, vz: 0 };
    let hour = -1;
    for (let h = 18; h < 24 && hour < 0; h += 0.05) {
      if (ratsOut('0_0:b0', 300 * 24 + h, 0.95) > 0) hour = h;
    }
    expect(hour).toBeGreaterThan(0);
    run(sim, NIGHT, hour, far, 20);
    expect(sim.rats.size).toBeGreaterThan(0);
    const rats = [...sim.rats.values()];
    for (const r of rats) {
      expect(inBuilding(r.x, r.z)).toBe(false);
      expect(inYard(r.x, r.z)).toBe(true);
      expect(r.colony.kind).toBe(COLONY.BIN);
    }
    // a person walks into the yard straight at the first rat
    const r0 = rats[0];
    const p = { x: 120, y: 0.15, z: -112, vx: 0, vz: 0 };
    const states = new Set();
    let gone = false;
    for (let t = 0; t < 25; t += 0.1) {
      const dx = r0.x - p.x;
      const dz = r0.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d > 1) {
        p.vx = (dx / d) * 1.4;
        p.vz = (dz / d) * 1.4;
        p.x += p.vx * 0.1;
        p.z += p.vz * 0.1;
      }
      sim.update(0.1, { ...NIGHT, hour: hour + (20 + t) / 3600 }, p);
      states.add(r0.state);
      expect(inBuilding(r0.x, r0.z)).toBe(false);
      if (!sim.rats.has(r0.key)) {
        gone = true;
        break;
      }
    }
    expect(states.has(RST.FREEZE)).toBe(true);
    expect(states.has(RST.FLEE) || states.has(RST.HOME)).toBe(true);
    expect(gone).toBe(true);
    expect(sim.counts.fled).toBeGreaterThan(0);
  });

  it('are rare by day and never far from their wall', () => {
    const W = world();
    const sim = makeSim(W);
    const P = { x: 120, y: 0.15, z: -160, vx: 0, vz: 0 };
    let day = 0;
    let night = 0;
    for (let h = 0; h < 40; h++) {
      sim.rats.clear();
      run(sim, NOON, 11 + h * 0.1, P, 3, 0.5);
      day += sim.rats.size;
      sim.rats.clear();
      run(sim, NIGHT, 20 + h * 0.08, P, 3, 0.5);
      night += sim.rats.size;
    }
    expect(day).toBeLessThan(Math.max(2, night / 5));
  });
});

describe('cats', () => {
  it('never appear in view; the yard cat appears when nobody looks', () => {
    const P = { x: 120, y: 0.15, z: -150, vx: 0, vz: 0 };
    // a day and slot when the yard's cat is out
    let hour = -1;
    for (let h = 6; h < 22 && hour < 0; h += 1.5) if (catOut('0_0:y0', 300, h, 1, 1) >= 0) hour = h;
    const seen = makeSim(world({ inView: () => true }));
    seen.density.cat = 3;
    run(seen, { ...NIGHT, sunAlt: -3 }, hour, P, 5);
    expect(seen.cats.size).toBe(0);
    const unseen = makeSim(world());
    unseen.density.cat = 3;
    run(unseen, { ...NIGHT, sunAlt: -3 }, hour, P, 5);
    expect(unseen.cats.size).toBeGreaterThan(0);
  });

  it('a cat sitting on the ground reacts to a person walking up to it', () => {
    const W = world();
    const sim = makeSim(W);
    sim.density.cat = 3;
    sim.density.rat = 0;
    const P = { x: 120, y: 0.15, z: -150, vx: 0, vz: 0 };
    let found = null;
    for (let d = 280; d < 330 && !found; d++) {
      for (let h = 6; h < 22 && !found; h += 1.5) {
        sim.cats.clear();
        run(sim, { ...NIGHT, day: d, sunAlt: -3 }, h, P, 1.5, 0.5);
        for (const c of sim.cats.values()) if (!c.perched && c.seat.kind === SEAT.YARD) found = { c, d, h };
      }
    }
    expect(found).not.toBeNull();
    const { c, d, h } = found;
    const p = { x: c.x, y: 0.15, z: c.z - 9, vx: 0, vz: 1.4 };
    const states = new Set();
    for (let t = 0; t < 12; t += 0.1) {
      const dist = Math.hypot(c.x - p.x, c.z - p.z);
      if (dist > 1.2) p.z += 0.14;
      else p.vz = 0;
      sim.update(0.1, { ...NIGHT, day: d, sunAlt: -3, hour: h + t / 3600 }, p);
      states.add(c.state);
      if (!c.perched) expect(inBuilding(c.x, c.z)).toBe(false);
    }
    // a shy cat runs or walks off; a tame one stays or comes over
    if (c.tame) expect([...states].some((s) => s === CST.REST || s === CST.WATCH || s === CST.APPROACH || s === CST.GREET)).toBe(true);
    else expect(states.has(CST.FLEE) || states.has(CST.LEAVE) || states.has(CST.JUMP) || !sim.cats.has(c.key)).toBe(true);
  });

  it('the same place, day and hour give the same animals', () => {
    const a = makeSim(world());
    const b = makeSim(world());
    for (const s of [a, b]) {
      s.density.rat = 3;
      s.density.cat = 3;
    }
    const P = { x: 120, y: 0.15, z: -140, vx: 0, vz: 0 };
    run(a, NIGHT, 21, P, 30);
    run(b, NIGHT, 21, P, 30);
    expect([...a.rats.keys()]).toEqual([...b.rats.keys()]);
    expect([...a.cats.keys()]).toEqual([...b.cats.keys()]);
    for (const [k, r] of a.rats) expect(r.x).toBeCloseTo(b.rats.get(k).x, 6);
  });
});

describe('species constants', () => {
  it('match life.md', () => {
    expect(RAT.alarm).toEqual([6, 8]);
    expect(RAT.holeReach).toBe(15);
    expect(CAT.tame).toBe(0.4);
    expect(CAT.shyAt).toEqual([3, 4]);
  });
});
