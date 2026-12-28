/**
 * The people one looks in the face: the two near levels (near.js), the heads and the hair (shapes.js), the sheet of folds (cloth.js), the cut of the
 * clothes (outfit.js).
 */
import { describe, it, expect } from 'vitest';
import { buildPerson } from '../src/sim/people/near.js';
import { BONE, FEAT, REGION, visibleTriangles } from '../src/sim/people/model.js';
import { CAP, CURTAIN, FACES, HAIR, HAIR_CORNERS, HAIR_OF, HAIR_ROW, LINE_COL, TABLE_H, TABLE_W, SIZE_COL, facesOf, hairIndex, hairline, headNet, packNormal, shapeTable } from '../src/sim/people/shapes.js';
import { PERSON_FRAG_HEADER } from '../src/sim/people/paint.js';
import { TILE, clothSheet } from '../src/sim/people/cloth.js';
import { CUT, LEGS, MARK, PATTERN, QUILTED, dressUp } from '../src/sim/people/outfit.js';
import { KIND, LAYOUT, STRIDE, createLookInfo, makeLook } from '../src/sim/people/look.js';
import { ROLE, applyRole } from '../src/sim/people/roles.js';
import { Rng, seedFrom } from '../src/core/rng.js';

const finite = (a) => { for (const v of a) if (!Number.isFinite(v)) return false; return true; };

describe('the near figures', () => {
  const figs = [buildPerson(0), buildPerson(1)];

  it('keep to the budget: some six and a half thousand triangles on a dressed person close by, a fifth of it further off', () => {
    const typical = FEAT.COLLAR | FEAT.SHOULDERBAG;
    const winter = FEAT.SKIRT | FEAT.BEANIE | FEAT.SCARF;
    // (840 more since the faces: the rounder profile and the two layers of loose strands over the hair, tests/people.faces.test.js;
    //  under a hat the strands are hidden by the shader, which this count does not know)
    expect(visibleTriangles(figs[0], typical)).toBeLessThan(7450);
    expect(visibleTriangles(figs[0], winter)).toBeLessThan(7850);
    // (with every hat, bag and cape, of which a person wears a few: 6800 to 8000 are drawn)
    // (10 121 with the three joints of every finger, tests/people.close.test.js; 10 961 with the faces)
    expect(figs[0].triangles).toBeLessThan(11000);
    expect(visibleTriangles(figs[1], typical)).toBeLessThan(1300);
    expect(figs[1].triangles).toBeLessThan(2200);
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

  it('wear hats of their own size: a cap and a knitted hat stand a finger off the skull at the back, not three', () => {
    const M = headNet().master;
    let skull = 0;
    for (let i = 0; i < M.length; i += 3) if (M[i + 1] > 0.17) skull = Math.max(skull, M[i + 2]);
    for (const f of figs) {
      for (const mask of [FEAT.CAP, FEAT.BEANIE]) {
        let back = 0;
        for (let i = 0; i < f.vertices; i++) if (f.info[i * 4] === BONE.HEAD && f.info[i * 4 + 2] === mask) back = Math.max(back, f.position[i * 3 + 2]);
        expect(back - skull).toBeLessThan(0.016);
        expect(back - skull).toBeGreaterThan(0.002);
      }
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

  it('stay light: a head of 900 triangles at most, the hair 900, a quarter in the middle distance', () => {
    const h = headNet();
    expect(h.near.length / 3).toBeLessThanOrEqual(900);
    expect(h.mid.length / 3).toBeLessThanOrEqual(260);
    expect(hairIndex(0).length / 3).toBeLessThanOrEqual(900);
    expect(hairIndex(1).length / 3).toBeLessThanOrEqual(220);
    for (const i of h.mid) expect(i).toBeLessThan(h.midCorners);
  });

  /** A corner of a hairstyle in millimetres of the head: to the left, up from the eyes, forward. */
  const hair = (style, i, hat = 0) => { const o = ((HAIR_ROW + HAIR.indexOf(style) * 2 + hat) * TABLE_W + i) * 4; return [-t.data[o] * 1000, (t.data[o + 1] - 0.183) * 1000, -(t.data[o + 2] + 0.008) * 1000, t.data[o + 3]]; };
  const HANGING = ['bob', 'bobpart', 'long', 'wavy', 'longbangs', 'curls'];

  it('let long hair and a bob hang from the crown in one piece: no step where the cap ends, an even hem, nothing far out', () => {
    for (const s of HANGING) {
      const hem = [];
      for (let i = 1; i < CURTAIN.cols - 1; i++) {
        // the first row of what hangs is the row of the cap it grows from: the same place, the same light
        expect(hair(s, CAP.cols * CAP.rows + i), s).toEqual(hair(s, 8 * CAP.cols + 4 + i - 1));
        hem.push(hair(s, CAP.cols * CAP.rows + (CURTAIN.rows - 2) * CURTAIN.cols + i)[1]);
      }
      // the hem rises and falls in long waves, it is no saw
      const step = hem.slice(1).map((y, k) => y - hem[k]);
      expect(Math.max(...step.map(Math.abs)), `${s} hem`).toBeLessThan(12);
      expect(step.filter((v, k) => k > 0 && v * step[k - 1] < 0).length, `${s} hem`).toBeLessThanOrEqual(6);
    }
  });

  it('cover the ears where hair hangs, and say so to the shader, which presses them flat', () => {
    for (const s of HAIR) {
      const o = ((HAIR_ROW + HAIR.indexOf(s) * 2) * TABLE_W + LINE_COL) * 4;
      expect(t.data[o + 1], s).toBe(HANGING.includes(s) ? 1 : 0);
      if (!t.data[o + 1]) continue;
      for (let i = CAP.cols * CAP.rows; i < CAP.cols * CAP.rows + CURTAIN.cols * (CURTAIN.rows - 1); i++) {
        const [x, y, z] = hair(s, i), col = (i - CAP.cols * CAP.rows) % CURTAIN.cols;
        if (col > 0 && col < CURTAIN.cols - 1 && y > -32 && z > -32 && z < 10) expect(Math.abs(x), `${s} ${col}`).toBeGreaterThan(74);
      }
    }
  });

  it('end short hair in the skin, along the line the shader paints on it: over the forehead, not on top of it', () => {
    expect(hairline(0, 95, 0)).toBeLessThan(70);
    expect(hairline(0, 95, 0)).toBeGreaterThan(55);
    for (const s of ['crew', 'side', 'fade', 'pony']) {
      const front = hair(s, (CAP.rows - 2) * CAP.cols);
      expect(front[1], s).toBeLessThan(85);
      expect(front[2], s).toBeGreaterThan(75);
    }
    // (the numbers of the two lines are the same)
    const glsl = PERSON_FRAG_HEADER.slice(PERSON_FRAG_HEADER.indexOf('float pedHairline'));
    for (const v of ['65.0 +', 'mix(27.0', '5.0 : -14.0', 'mix(31.0', 'mix(-40.0', '-63.0']) expect(glsl.slice(0, 700), v).toContain(v);
    expect([hairline(0, 95, 0), hairline(70, 20, 5), hairline(70, 20, -2), hairline(75, -10, 0), hairline(60, -45, 0), hairline(0, -80, 0)].map(Math.round)).toEqual([65, -14, 5, 31, -40, -63]);
  });

  it('keep the light of the cheek at the corners of the mouth: no wedge of shadow up from there', () => {
    const net = headNet(), M = net.master;
    let found = 0;
    for (let i = 0; i < net.corners; i++) {
      const x = Math.abs(M[i * 3] * 1000), y = (M[i * 3 + 1] - 0.183) * 1000, z = -(M[i * 3 + 2] + 0.008) * 1000;
      if (Math.abs(x - 26) > 3 || Math.abs(y + 72) > 3 || z < 78) continue;
      found++;
      for (let f = 0; f < FACES.length; f++) {
        const v = t.data[(f * TABLE_W + i) * 4 + 3], a = (Math.floor(v / 65536) / 255) * 2 - 1, b = ((Math.floor(v / 256) % 256) / 255) * 2 - 1;
        // (a normal that looks forward is folded over in its two numbers)
        const n = [(1 - Math.abs(b)) * Math.sign(a), (1 - Math.abs(a)) * Math.sign(b), 1 - Math.abs(a) - Math.abs(b)], l = Math.hypot(...n);
        expect(n[2] / l).toBeLessThan(-0.6);
        expect(n[1] / l).toBeGreaterThan(-0.3);
        expect((v % 256) / 255).toBeGreaterThan(0.9);
      }
    }
    expect(found).toBe(2);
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

  it('does not put everybody into the same quilted jacket: a third about zero, half in a frost, the rest in parkas and wool', () => {
    for (const [temp, want] of [[-3, QUILTED[0]], [-15, QUILTED[1]]]) {
      const n = {};
      for (let k = 0; k < 600; k++) { look(KIND.RESIDENT, k, temp); n[cutOf()] = (n[cutOf()] || 0) + 1 / 600; }
      expect(Math.abs((n[CUT.PUFFER] || 0) - want), `${temp}`).toBeLessThan(0.08);
      expect(n[CUT.COAT] || 0, `${temp}`).toBeGreaterThan(0.1);
      expect(n[CUT.JACKET] || 0, `${temp}`).toBeGreaterThan(0.1);
    }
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
