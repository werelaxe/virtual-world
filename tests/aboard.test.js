/**
 * People aboard (src/sim/people/aboard.js, breath.js, src/sim/carriages/crew.js, src/sim/transit/crew.js): costumes of the
 * coachman, seats, the places behind the glass that the shader and the figures share, the fading at a door.
 */
import { describe, it, expect } from 'vitest';
import { Scene } from 'three';
import { LAYOUT as L, STRIDE } from '../src/sim/people/look.js';
import { FEAT, pieceShown, specialHat } from '../src/sim/people/model.js';
import { ACT } from '../src/sim/people/rig.js';
import { CABIN, ABOARD_NEAR } from '../src/sim/people/aboard.js';
import { Breath } from '../src/sim/people/breath.js';
import { COSTUME, pickTurnout } from '../src/sim/carriages/catalog.js';
import { Turnout } from '../src/sim/carriages/turnout.js';
import { VTYPE } from '../src/sim/carriages/vehicles.js';
import { crewCount, crewOf, drawCrew, horseBreath } from '../src/sim/carriages/crew.js';
import { ABOARD_GLASS, PLACES, PLACE_GLSL, drawCrews, glassRadius, placeHash, placesOf } from '../src/sim/transit/crew.js';
import { MODELS } from '../src/sim/transit/catalog.js';
import { TransitVehicle, layTrail } from '../src/sim/transit/draw.js';
import { seatsOf } from '../src/sim/transit/interior.js';
import { sectionToWorld } from '../src/sim/transit/trail.js';

const renderer = (n = 200) => ({ lods: [0, 1].map(() => ({ data: new Float32Array(n * STRIDE), count: 0, capacity: n, ready: true })) });
const all = (R) => R.lods.flatMap((l) => Array.from({ length: l.count }, (_, i) => l.data.subarray(i * STRIDE, (i + 1) * STRIDE)));

function turnout(type, costume, winter) {
  const spec = pickTurnout(3.3, { snow: type === VTYPE.SLEIGH, winter });
  spec.type = type;
  spec.costume = costume;
  spec.look[0] = costume;
  const n = type === VTYPE.COACH ? 2 : 1;
  while (spec.horses.length < n) spec.horses.push({ ...spec.horses[0] });
  spec.horses.length = spec.n = n;
  const t = new Turnout(spec);
  t.state.passengers = 2;
  t.state.bodies = false;
  for (let k = 0; k < 60; k++) t.update(k ? 1 / 60 : 0, 100, 50, 0.6, 0, () => 0);
  t.pack({ lamps: 0 });
  return t;
}

describe('the people of a carriage', () => {
  it('sit on the box and in the seats, and a coach hides its passengers', () => {
    for (const [type, n] of [[VTYPE.LANDAU, 3], [VTYPE.COACH, 1], [VTYPE.SLEIGH, 3]]) {
      const t = turnout(type, COSTUME.LIVERY, type === VTYPE.SLEIGH);
      const R = renderer();
      drawCrew(t, R, { x: 100, y: 1.6, z: 50 }, 15);
      const p = all(R);
      expect(p.length).toBe(n);
      expect(crewCount(t)).toBe(n);
      for (const q of p) {
        expect(q.every(Number.isFinite)).toBe(true);
        // on the carriage: near the turnout, hips between 0.6 and 2.2 m
        expect(Math.hypot(q[L.X] - 100, q[L.Z] - 50)).toBeLessThan(7);
        expect(q[L.Y] + 0.5).toBeGreaterThan(0.5);
        expect(q[L.Y] + 0.5).toBeLessThan(2.3);
      }
      expect(Math.floor(p[0][L.SIT])).toBe(ACT.REINS);
    }
  });

  it('wear the costumes of the style book, and in a frost fur and rugs', () => {
    const hat = (c, temp) => {
      const f = crewOf(turnout(VTYPE.LANDAU, c, temp < 0), temp).rec[L.FLAGS];
      return [FEAT.TRICORN, FEAT.TOPHAT, FEAT.FURHAT, FEAT.FLATCAP].filter((h) => pieceShown(h, f));
    };
    expect(hat(COSTUME.LIVERY, 15)).toEqual([FEAT.TRICORN]);
    expect(hat(COSTUME.CAPED, 15)).toEqual([FEAT.TOPHAT]);
    expect(hat(COSTUME.JACKET, 15)).toEqual([FEAT.FLATCAP]);
    expect(hat(COSTUME.LIVERY, -8)).toEqual([FEAT.FURHAT]);
    expect(hat(COSTUME.JACKET, -8)).toEqual([FEAT.FURHAT]);
    expect(specialHat(FEAT.TRICORN)).toBeFalsy();
    const rec = crewOf(turnout(VTYPE.SLEIGH, COSTUME.JACKET, true), -8);
    expect(rec.rug).toBe(true);
    for (const i of [1, 2]) expect(rec.rec[i * STRIDE + L.FLAGS] & FEAT.SKIRT).toBeTruthy();
    expect(crewOf(turnout(VTYPE.LANDAU, COSTUME.JACKET, false), 18).rug).toBe(false);
  });

  it('breathe in the cold only, the horses too, near the eye only', () => {
    const uniforms = { uTime: { value: 1 } };
    const B = new Breath(new Scene(), uniforms);
    const t = turnout(VTYPE.COACH, COSTUME.CAPED, true);
    const R = renderer();
    const eye = { x: 100, y: 1.6, z: 50 };
    drawCrew(t, R, eye, -8);
    const crews = [{ breath: (b) => horseBreath(t, b) }];
    B.update(R, eye, -8, crews);
    expect(B.count).toBe(1 + 2);
    expect(B.p.subarray(0, B.count * 4).every(Number.isFinite)).toBe(true);
    B.update(R, eye, 12, crews);
    expect(B.count).toBe(0);
    expect(B.mesh.visible).toBe(false);
    B.update(R, { x: 160, y: 1.6, z: 50 }, -8, crews);
    expect(B.count).toBe(0);
    B.dispose();
  });
});

describe('the people of trams and buses', () => {
  const vehicle = (id, load) => {
    const mi = MODELS.findIndex((m) => m.id === id);
    const v = new TransitVehicle(mi, 77);
    layTrail(v.trail, 0, 0, 0, 0, 0, v.info.length + 12, NaN);
    v.load = load;
    v.lights = 0;
    v.place();
    return v;
  };

  it('take the same places in the shader and among the figures', () => {
    // the hash in plain 32-bit steps, as GLSL runs them
    const glsl = (ci, j, seed) => {
      const M = 0xffffffffn;
      let h = ((BigInt(ci + 64) * 0x9e3779b1n) & M) ^ ((BigInt(j + 1) * 0x85ebca6bn) & M) ^ BigInt(Math.floor(Math.fround(seed) * 65536));
      h = ((h ^ (h >> 15n)) * 0x2c1b3c6dn) & M;
      h = ((h ^ (h >> 12n)) * 0x297a2d39n) & M;
      return Number((h ^ (h >> 15n)) & 0xffffn) / 65536;
    };
    for (let ci = 0; ci < 30; ci++) for (const j of [0, 3, 8, 9, 10]) for (const seed of [0.13, 0.77]) expect(placeHash(ci, j, seed)).toBe(glsl(ci, j, seed));
    for (const c of ['0x9e3779b1u', '0x85ebca6bu', '0x2c1b3c6du', '0x297a2d39u']) expect(PLACE_GLSL).toContain(c);
  });

  it('sit inside every model, clear of the doors, more of them the fuller it is', () => {
    for (const m of MODELS) {
      m.sections.forEach((s, si) => {
        const few = placesOf(m, si, 0.37, 0.1);
        const many = placesOf(m, si, 0.37, 0.95);
        expect(many).toBeGreaterThanOrEqual(few);
        expect(many).toBeLessThan(PLACES.length);
        for (let i = 0; i < many; i++) {
          const p = PLACES[i];
          expect(Math.abs(p.x)).toBeLessThan(m.hw - 0.3);
          expect(Math.abs(p.z)).toBeLessThan(s.L / 2 - 0.2);
        }
        const mi = MODELS.indexOf(m);
        const seats = seatsOf(mi, si);
        expect(seats.length).toBeGreaterThan(3);
        for (const e of seats) expect(Math.abs(e.x)).toBeLessThan(m.hw - 0.25);
      });
    }
  });

  it('are figures within the radius the windows leave out, and no farther', () => {
    const v = vehicle('maz203', 0.7);
    v.people.length = 0;
    const side = [0, 0, 0];
    sectionToWorld(v.pose, 0, v.def.hw + 3, 1.6, 0, side);
    const eye = { x: side[0], y: side[1], z: side[2] };
    v.glassR = glassRadius([v], eye);
    expect(v.glassR).toBeGreaterThan(5);
    expect(v.glassR).toBeLessThanOrEqual(ABOARD_GLASS);
    const R = renderer();
    drawCrews([v], R, eye, 3, 10);
    const p = all(R);
    expect(p.length).toBeGreaterThan(12);
    expect(p.length).toBeLessThan(60);
    for (const q of p) {
      expect(q[L.FADE]).toBe(1 + CABIN.GLASS);
      expect(Math.hypot(q[L.X] - eye.x, q[L.Z] - eye.z)).toBeLessThan(ABOARD_GLASS);
    }
    expect(p.filter((q) => Math.floor(q[L.SIT]) === ACT.WHEEL).length).toBe(1);
    // the same person sits there in the next frame, and nobody is drawn without a radius
    const again = renderer();
    drawCrews([v], again, eye, 3, 10);
    expect(Array.from(all(again)[0])).toEqual(Array.from(p[0]));
    v.glassR = 0;
    const none = renderer();
    drawCrews([v], none, eye, 3, 10);
    expect(all(none).length).toBe(0);
    expect(ABOARD_NEAR).toBeGreaterThan(4);
  });
});
