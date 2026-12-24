/**
 * The people one looks in the face: the two near levels (near.js), the heads and the hair (shapes.js), the sheet of folds (cloth.js), the cut of the
 * clothes (outfit.js).
 */
import { describe, it, expect } from 'vitest';
import { buildPerson } from '../src/sim/people/near.js';
import { BONE, FEAT, REGION, visibleTriangles } from '../src/sim/people/model.js';
import { FACES, HAIR, HAIR_CORNERS, HAIR_OF, HAIR_ROW, TABLE_H, TABLE_W, SIZE_COL, facesOf, hairIndex, headNet, packNormal, shapeTable } from '../src/sim/people/shapes.js';
import { TILE, clothSheet } from '../src/sim/people/cloth.js';
import { CUT, LEGS, MARK, PATTERN, dressUp } from '../src/sim/people/outfit.js';
import { KIND, LAYOUT, STRIDE, createLookInfo, makeLook } from '../src/sim/people/look.js';
import { ROLE, applyRole } from '../src/sim/people/roles.js';
import { Rng, seedFrom } from '../src/core/rng.js';

const finite = (a) => { for (const v of a) if (!Number.isFinite(v)) return false; return true; };

describe('the near figures', () => {
  const figs = [buildPerson(0), buildPerson(1)];

  it('keep to the budget: some five thousand triangles on a dressed person close by, a fifth of it further off', () => {
    const typical = FEAT.COLLAR | FEAT.SHOULDERBAG;
    const winter = FEAT.SKIRT | FEAT.BEANIE | FEAT.SCARF;
    expect(visibleTriangles(figs[0], typical)).toBeLessThan(5000);
    expect(visibleTriangles(figs[0], winter)).toBeLessThan(5600);
    expect(figs[0].triangles).toBeLessThan(7600);
    expect(visibleTriangles(figs[1], typical)).toBeLessThan(1300);
    expect(figs[1].triangles).toBeLessThan(1900);
  });

  it('are whole: finite numbers, unit normals, shares of a second bone within 0..1', () => {
    for (const f of figs) {
      for (const a of [f.position, f.normal, f.info, f.morph, f.heavy, f.ext]) expect(finite(a)).toBe(true);
      expect(f.ext.length).toBe(f.vertices * 4);
      for (let i = 0; i < f.vertices; i++) {
        const l = Math.hypot(f.normal[i * 3], f.normal[i * 3 + 1], f.normal[i * 3 + 2]);
        expect(Math.abs(l - 1)).toBeLessThan(0.02);
        const bone = f.info[i * 4];
        if (f.info[i * 4 + 2] === 0 && bone >= BONE.THIGH_L && bone <= BONE.FARM_R) expect(Math.abs(f.ext[i * 4])).toBeLessThanOrEqual(1);
      }
      for (const i of f.index) expect(i).toBeLessThan(f.vertices);
    }
  });

  it('have shoulders that fall and arms that start inside them', () => {
    const f = figs[0];
    // the highest point of the trunk over the arm joint is a hand below the neck
    let neck = 0;
    let joint = 0;
    for (let i = 0; i < f.vertices; i++) {
      if (f.info[i * 4] !== BONE.TORSO || f.info[i * 4 + 1] !== REGION.TOP || f.info[i * 4 + 2] !== 0) continue;
      const x = Math.abs(f.position[i * 3]);
      const y = f.position[i * 3 + 1];
      neck = Math.max(neck, y);
      if (x > 0.15) joint = Math.max(joint, y);
    }
    expect(neck - joint).toBeGreaterThan(0.04);
  });
});

describe('the heads and the hair', () => {
  const t = shapeTable();

  it('make a table that fits, finite, every normal in one exact number', () => {
    expect(t.width).toBe(TABLE_W);
    expect(t.height).toBe(TABLE_H);
    expect(finite(t.data)).toBe(true);
    expect(SIZE_COL).toBeLessThan(TABLE_W);
    expect(HAIR_CORNERS).toBeLessThanOrEqual(TABLE_W);
    for (let i = 3; i < t.data.length; i += 4) expect(t.data[i]).toBeLessThan(16777216);
    expect(packNormal(0, 0, -1, 1)).toBeLessThan(16777216);
  });

  it('are fourteen people and their relations: both sexes, all ages, no two alike', () => {
    expect(FACES.length).toBeGreaterThanOrEqual(40);
    for (const sex of [0, 1]) for (const age of ['y', 'm', 'o', 'c']) expect(facesOf(sex, age).length, `${sex}${age}`).toBeGreaterThan(0);
    const n = headNet().corners;
    for (let a = 0; a < FACES.length; a++) {
      for (let b = a + 1; b < FACES.length; b++) {
        let d = 0;
        for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(t.data[(a * TABLE_W + i) * 4 + c] - t.data[(b * TABLE_W + i) * 4 + c]));
        expect(d, `${a} ${b}`).toBeGreaterThan(0.0008);
      }
    }
  });

  it('stay light: a head of 900 triangles at most, the hair 700, a quarter in the middle distance', () => {
    const h = headNet();
    expect(h.near.length / 3).toBeLessThanOrEqual(900);
    expect(h.mid.length / 3).toBeLessThanOrEqual(260);
    expect(hairIndex(0).length / 3).toBeLessThanOrEqual(700);
    expect(hairIndex(1).length / 3).toBeLessThanOrEqual(220);
    for (const i of h.mid) expect(i).toBeLessThan(h.midCorners);
  });

  it('name only hairstyles that exist', () => {
    for (const [k, list] of Object.entries(HAIR_OF)) for (const i of list) expect(HAIR[i], k).toBeTruthy();
  });
});

describe('the sheet of folds', () => {
  it('is even in the mean, so it bends the light without changing the colour, and repeats round the body', () => {
    const { data, size } = clothSheet(256);
    let sx = 0;
    let sy = 0;
    let n = 0;
    for (const [a, b] of Object.values(TILE)) {
      for (let j = Math.ceil(a * size) + 2; j < b * size - 2; j++) {
        for (let i = 0; i < size; i++) {
          const o = (j * size + i) * 4;
          sx += data[o] - 128;
          sy += data[o + 1] - 128;
          n++;
        }
      }
    }
    expect(Math.abs(sx / n)).toBeLessThan(3);
    expect(Math.abs(sy / n)).toBeLessThan(3);
    expect(clothSheet(64).data).toEqual(clothSheet(64).data);
  });
});

describe('the cut of the clothes', () => {
  const rec = new Float32Array(STRIDE);
  const look = (kind, k, temp) => {
    makeLook(new Rng(seedFrom('near', kind, k)), kind, { temp, rain: 0, snow: 0, sun: 0.6 }, rec, 0, createLookInfo());
    return rec;
  };
  const cutOf = () => rec[LAYOUT.CLOTHES] & 15;

  it('goes with the weather and stays the same however often it is asked', () => {
    const seen = new Set();
    for (const temp of [-8, 10, 18, 25]) {
      for (let k = 0; k < 200; k++) {
        look(KIND.RESIDENT, k, temp);
        const cut = cutOf();
        seen.add(cut);
        if (temp > 22) expect([CUT.TEE, CUT.SHIRT, CUT.DRESS]).toContain(cut);
        if (temp < 0) expect([CUT.JACKET, CUT.COAT, CUT.PUFFER]).toContain(cut);
        const was = rec.slice();
        dressUp(rec, 0);
        expect([...rec]).toEqual([...was]);
        expect(rec[LAYOUT.FACE]).toBeLessThan(HAIR_ROW);
        expect(FACES[rec[LAYOUT.FACE]].sex).toBe(rec[LAYOUT.FEM] > 0.2 ? 1 : 0);
        expect(rec[LAYOUT.HAIRDO] === -1 || (rec[LAYOUT.HAIRDO] >= HAIR_ROW && rec[LAYOUT.HAIRDO] < TABLE_H - 1)).toBe(true);
      }
    }
    expect(seen.size).toBeGreaterThanOrEqual(9);
  });

  it('gives children the heads of children and the old those of the old', () => {
    for (let k = 0; k < 60; k++) {
      expect(FACES[look(KIND.CHILD, k, 18)[LAYOUT.FACE]].age).toBe('c');
      expect(FACES[look(KIND.ELDERLY, k, 18)[LAYOUT.FACE]].age).toBe('o');
      expect(rec[LAYOUT.CLOTHES + 1] & MARK.LIPS).toBe(0);
    }
  });

  it('puts a groom in a jacket with lapels, a cleaner in a vest, a hussar in nothing of ours', () => {
    look(KIND.RESIDENT, 5, 18);
    applyRole(rec, 0, ROLE.GROOM, new Rng(3), { temp: 18 });
    expect(cutOf()).toBe(CUT.BLAZER);
    expect((rec[LAYOUT.CLOTHES] >> 4) & 15).toBe(PATTERN.NONE);
    expect(rec[LAYOUT.CLOTHES + 1] & 7).toBe(LEGS.FORMAL);
    look(KIND.CLEANER, 1, 10);
    expect(cutOf()).toBe(CUT.VEST);
    look(KIND.HUSSAR, 1, 10);
    expect(cutOf()).toBe(CUT.NONE);
  });
});
