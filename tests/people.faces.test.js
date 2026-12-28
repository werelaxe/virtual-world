/**
 * Faces and hair beside which one stands (near.js, shapes.js, render.js, paint.js): the rounder profile, the loose strands over the hair, the forehead under
 * a fringe, the lids, the glance and the speaking mouth packed into one number, the hair that lies on the back, the price of it all.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildPerson, plainPerson, HAIR_LAYERS } from '../src/sim/people/near.js';
import { BONE, FEAT, REGION } from '../src/sim/people/model.js';
import { CAP, CURTAIN, HAIR, HAIR_ROW, LINE_COL, ROUND, SIZE_COL, TABLE_W, UNDER_MID, hairIndex, headNet, looseOf, roundOf, shapeTable, underHair } from '../src/sim/people/shapes.js';
import { LOOSE_END } from '../src/sim/people/render.js';
import { PERSON_PAINT, PERSON_GLOSS, PERSON_FRAG_HEADER } from '../src/sim/people/paint.js';

const src = (f) => readFileSync(new URL(`../src/sim/people/${f}`, import.meta.url), 'utf8');
const near = buildPerson(0), mid = buildPerson(1);
const CAPN = CAP.cols * CAP.rows, CURN = CURTAIN.cols * CURTAIN.rows;
/** Triangles of a figure whose three corners pass `f(vertex)`. */
const triangles = (fig, f) => { const out = []; for (let t = 0; t < fig.index.length; t += 3) { const a = fig.index[t], b = fig.index[t + 1], c = fig.index[t + 2]; if (f(a) && f(b) && f(c)) out.push([a, b, c]); } return out; };
const isHead = (fig) => (i) => fig.info[i * 4] === BONE.HEAD && fig.info[i * 4 + 2] === 0;
const isHair = (fig) => (i) => isHead(fig)(i) && fig.info[i * 4 + 1] === REGION.HAIR;
const isSkin = (fig) => (i) => isHead(fig)(i) && fig.info[i * 4 + 1] !== REGION.HAIR;

describe('a corner between two of the head (roundOf, the twin of pedRound)', () => {
  it('lies on the round of the two: between two points of a ball it is nearly on the ball, not on the chord', () => {
    const R = 0.09;
    for (const ang of [0.1, 0.25, 0.4]) {
      const a = [Math.sin(-ang) * R, Math.cos(ang) * R, 0], b = [Math.sin(ang) * R, Math.cos(ang) * R, 0];
      const na = a.map((v) => v / R), nb = b.map((v) => v / R);
      const { p, n } = roundOf(a, na, b, nb);
      const chord = R - Math.cos(ang) * R, left = R - Math.hypot(...p);
      expect(left).toBeLessThan(chord * 0.5); // (the chord's middle is `chord` under the ball)
      expect(left).toBeGreaterThan(-chord * 0.2); // (and it does not stand out of it)
      expect(Math.abs(Math.hypot(...n) - 1)).toBeLessThan(1e-9);
      expect(n[1]).toBeGreaterThan(0.99);
    }
    expect(ROUND).toBeGreaterThan(0.3);
    expect(ROUND).toBeLessThan(0.8);
  });

  it('stays on the straight line over a fold, where the two corners look different ways, and never gives a NaN', () => {
    const a = [0, 0, 0], b = [0.01, 0, 0];
    const fold = roundOf(a, [0, 1, 0], b, [1, 0, 0]);
    expect(fold.p).toEqual([0.005, 0, 0]);
    const against = roundOf(a, [0, 1, 0], b, [0, -1, 0]);
    for (const v of [...against.p, ...against.n]) expect(Number.isFinite(v)).toBe(true);
  });

  it('is the same in the shader: the same share, the same limits of the fold', () => {
    const r = src('render.js');
    expect(r).toContain('vec3 pedRound(');
    expect(r).toMatch(/\$\{\(ROUND \* 0\.5\)\.toFixed\(4\)\} \* smoothstep\(0\.3, 0\.8, dot\(na, nb\)\)/);
    expect(src('shapes.js')).toMatch(/ROUND \* ramp\(0\.3, 0\.8, dot\(na, nb\)\)/);
  });
});

describe('the profile of the close face', () => {
  const N = headNet(), M = N.master;
  const skin = [...new Set(triangles(near, isSkin(near)).flat())];
  const extra = skin.filter((i) => near.morph[i * 3 + 2] > 0.5);

  it('has a corner more between every two of the strip down the middle of the face, each with two parents that are neighbours in the net', () => {
    expect(extra.length).toBeGreaterThan(150);
    expect(extra.length).toBeLessThan(330);
    const edges = new Set();
    for (let t = 0; t < N.near.length; t += 3) for (let q = 0; q < 3; q++) { const a = N.near[t + q], b = N.near[t + ((q + 1) % 3)]; edges.add(Math.min(a, b) * 4096 + Math.max(a, b)); }
    for (const i of extra) {
      const lo = Math.round(near.morph[i * 3]), hi = Math.round(near.morph[i * 3 + 2]) - 1;
      expect(edges.has(Math.min(lo, hi) * 4096 + Math.max(lo, hi))).toBe(true);
      for (const c of [lo, hi]) {
        const x = M[c * 3] * 1000, y = (M[c * 3 + 1] - 0.183) * 1000, z = -(M[c * 3 + 2] + 0.008) * 1000;
        expect(Math.abs(x)).toBeLessThan(20);
        expect(z).toBeGreaterThan(60);
        expect(y).toBeLessThan(14); // (not the forehead: a fringe lies close on it)
      }
    }
  });

  it('leaves no corner hanging on an edge: every edge of the head is shared by two triangles, as in the net', () => {
    const count = new Map();
    // (corners written twice for the paint are one place: count by parents)
    const key = (i) => `${Math.round(near.morph[i * 3])}/${Math.round(near.morph[i * 3 + 2])}`;
    for (const [a, b, c] of triangles(near, isSkin(near))) for (const [p, q] of [[a, b], [b, c], [c, a]]) { const k = [key(p), key(q)].sort().join(' '); count.set(k, (count.get(k) || 0) + 1); }
    let open = 0;
    for (const n of count.values()) if (n !== 2) open++;
    // (the net itself is open where the neck goes into the collar)
    const base = new Map();
    for (let t = 0; t < N.near.length; t += 3) for (let q = 0; q < 3; q++) { const a = N.near[t + q], b = N.near[t + ((q + 1) % 3)], k = [a, b].sort((x, y) => x - y).join(' '); base.set(k, (base.get(k) || 0) + 1); }
    let openBase = 0;
    for (const n of base.values()) if (n !== 2) openBase++;
    expect(open).toBe(openBase);
  });

  it('is not on the level behind, which keeps the net as it is', () => {
    const s = [...new Set(triangles(mid, isSkin(mid)).flat())];
    expect(s.every((i) => mid.morph[i * 3 + 2] < 0.5)).toBe(true);
  });
});

describe('the loose strands over the hair', () => {
  const layerOf = (fig) => (i) => Math.round(fig.morph[i * 3 + 2]);
  const hair = triangles(near, isHair(near));

  it(`are ${HAIR_LAYERS} thin layers on every other corner of the hair, and only close by`, () => {
    const by = [0, 0, 0];
    for (const [a] of hair) by[layerOf(near)(a)]++;
    expect(by[0]).toBe(hairIndex(0).length / 3);
    expect(by[1]).toBe(by[2]);
    expect(by[1]).toBeGreaterThan(100);
    expect(by[1]).toBeLessThan(hairIndex(1).length / 3 + 1);
    for (const t of hair) expect(new Set(t.map(layerOf(near))).size).toBe(1); // (a triangle is of one layer)
    expect(triangles(mid, isHair(mid)).every((t) => t.every((i) => layerOf(mid)(i) === 0))).toBe(true);
  });

  it('keep away from the two front edges of what hangs, where the coarser layer would stand beside the lock', () => {
    for (const t of hair) {
      if (layerOf(near)(t[0]) === 0) continue;
      for (const i of t) { const c = Math.round(near.morph[i * 3]); if (c >= CAPN && c < CAPN + CURN) { const col = (c - CAPN) % CURTAIN.cols; expect(col > 0 && col < CURTAIN.cols - 1).toBe(true); } }
    }
  });

  it('stand off by the measure of the style: a crop hardly, long hair a finger; nothing under a hat', () => {
    const { data } = shapeTable();
    for (let s = 0; s < HAIR.length; s++) {
      const o = ((HAIR_ROW + 2 * s) * TABLE_W + LINE_COL) * 4;
      expect(data[o + 2]).toBeGreaterThanOrEqual(1.2 - 1e-6);
      expect(data[o + 2]).toBeLessThanOrEqual(6 + 1e-6);
      expect(data[o + 4 * TABLE_W + 2]).toBe(0); // (the row under a hat)
    }
    expect(looseOf({ cap: [10, 5, 8, 9] })).toBeCloseTo(1.2, 6);
    expect(looseOf({ cap: [10, 15, 8, 9] })).toBeCloseTo(3.6, 6);
    expect(looseOf({ cap: [10, 40, 8, 9] })).toBe(6);
  });

  it('are not drawn in the shadow map, under a hat or beyond a few metres, and are within the full-detail range of every preset', () => {
    const r = src('render.js');
    expect(r).toMatch(/depth \? 'pedHidden = true;'/);
    expect(r).toContain('if (pedHat || pedLoose <= 0.0) pedHidden = true;');
    expect(LOOSE_END).toBeGreaterThan(3);
    expect(LOOSE_END).toBeLessThanOrEqual(9); // (the full detail of the "low" preset ends at 9 m)
  });

  it('are left out of the plain people of the boats, who have no shader for them, and so is the finer profile: their net is the one from before', () => {
    const p = plainPerson(0, 3, 5), plain = buildPerson(0, true);
    expect(plain.triangles).toBe(near.triangles - 512 - 2 * triangles(near, (i) => isHair(near)(i) && layerOf(near)(i) === 1).length);
    expect(plain.triangles).toBe(10121);
    expect(p.index.length / 3).toBeLessThanOrEqual(plain.triangles);
    for (let i = 0; i < plain.vertices; i++) if (isHead(plain)(i)) expect(plain.morph[i * 3 + 2]).toBe(0);
    for (const v of p.position) expect(Number.isFinite(v)).toBe(true);
  });
});

describe('the forehead under the hair', () => {
  const { data } = shapeTable(), N = headNet(), mid0 = [0, 0.183, -0.008];
  const at = (row, col) => [0, 1, 2, 3].map((q) => data[(row * TABLE_W + col) * 4 + q]);

  it('keeps below a fringe from its lower edge, elsewhere from 50 mm over the eyes; not on a bald head, not behind the ears', () => {
    expect(underHair(0.03, -0.08, 0, 0)).toBe(0);
    expect(underHair(0.08, -0.08, 0, 0)).toBeCloseTo(0.035, 6);
    expect(underHair(0.04, -0.08, 0, 29)).toBeCloseTo(0.035, 6);
    expect(underHair(0.02, -0.08, 0, 29)).toBe(0);
    expect(underHair(0.08, -0.08, 100, 0)).toBe(0);
    expect(underHair(0.08, 0.02, 0, 0)).toBe(0);
    const r = src('render.js');
    expect(r).toContain('float pedLw = pedSt.w > 0.5 ? 0.001 * pedSt.w - 0.006 : 0.05;');
    expect(r).toContain("pedP -= pedO * ${lod === 0 ? '0.035' : `(pedSt.w > 0.5 ? ${(0.035 * UNDER_MID).toFixed(4)} : 0.035)`} * smoothstep(pedLw, pedLw + (pedSt.w > 0.5 ? 0.012 : 0.02), pedO.y)");
    expect(underHair(0.04, -0.08, 0, 29, 1)).toBeCloseTo(0.035 * UNDER_MID, 6);
    expect(underHair(0.08, -0.08, 0, 0, 1)).toBeCloseTo(0.035, 6);
  });

  it.each([0, 1])('never comes through the fringe, level %i: no corner of any of the faces under any style that has one (it showed as two pink patches on a child)', (lod) => {
    let seen = 0;
    const h = hairIndex(lod), corners = lod === 0 ? N.corners : N.midCorners;
    for (let s = 0; s < HAIR.length; s++) {
      const hairRow = HAIR_ROW + 2 * s, line = at(hairRow, LINE_COL);
      if (!(line[3] > 0)) continue;
      for (let face = 0; face < HAIR_ROW; face++) {
        const size = at(face, SIZE_COL);
        if (!(size[0] > 0)) continue;
        const hair = (c) => at(hairRow, c).slice(0, 3).map((v, q) => mid0[q] + (v - mid0[q]) * size[q]);
        const T = [];
        // (the cap without its last row, which turns in under the fringe and ends in the forehead on purpose)
        for (let t = 0; t < h.length && h[t] < CAPN; t += 3) if (![h[t], h[t + 1], h[t + 2]].some((i) => Math.floor(i / CAP.cols) >= CAP.rows - 1)) T.push([hair(h[t]), hair(h[t + 1]), hair(h[t + 2])]);
        for (let c = 0; c < corners; c++) {
          let p = at(face, c).slice(0, 3);
          const o = p.map((v, q) => v - mid0[q]), k = underHair(o[1], o[2], line[0], line[3], lod);
          p = p.map((v, q) => v - o[q] * k);
          const y = (p[1] - 0.183) * 1000;
          if (y < 5 || y > 75 || Math.abs(p[0]) > 0.062 || p[2] > -0.05) continue;
          let front = null;
          for (const [A, B, C] of T) {
            const d = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
            if (Math.abs(d) < 1e-12) continue;
            const u = ((p[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (p[1] - A[1])) / d, v = ((B[0] - A[0]) * (p[1] - A[1]) - (p[0] - A[0]) * (B[1] - A[1])) / d;
            if (u < 0 || v < 0 || u + v > 1) continue;
            const z = A[2] + u * (B[2] - A[2]) + v * (C[2] - A[2]);
            if (z < -0.02 && (front === null || z < front)) front = z;
          }
          if (front !== null) { seen++; expect(p[2] - front).toBeGreaterThanOrEqual(0); } // (forward is -z: the hair is before the skin)
        }
      }
    }
    expect(seen).toBeGreaterThan(lod === 0 ? 500 : 150);
  });
});

describe('the lids, the glance and the speaking mouth', () => {
  // the twins of the packing in render.js and of its reading in paint.js
  const pack = (lids, glance, talk) => 0.98 * lids + 2 * Math.floor((Math.min(4, Math.max(-4, glance)) + 4) * 12 + 0.5) + 256 * Math.floor(talk * 15 + 0.5);
  const unpack = (w) => { const talk = Math.floor(w / 256), glance = Math.floor((w - 256 * talk) * 0.5), lids = Math.min(1, Math.max(0, (w - 256 * talk - 2 * glance) / 0.98)); return { lids, glance: glance / 12 - 4, talk: talk / 15 }; };

  it('go through one number and come out as they went in: the lids exactly, the glance to a 24th of a millimetre, the mouth to a 30th', () => {
    for (const lids of [0, 0.13, 0.5, 1]) for (const glance of [-3.3, -1.21, 0, 0.04, 2.5, 3.3]) for (const talk of [0, 0.2, 0.55, 1]) {
      const w = pack(lids, glance, talk);
      expect(w).toBeLessThan(4096 + 1); // (far below 2^24: exact in a float)
      expect(Math.fround(w)).toBeCloseTo(w, 3);
      const u = unpack(Math.fround(w));
      expect(u.lids).toBeCloseTo(lids, 3);
      expect(Math.abs(u.glance - glance)).toBeLessThanOrEqual(1 / 24 + 1e-6);
      expect(Math.abs(u.talk - talk)).toBeLessThanOrEqual(1 / 30 + 1e-6);
    }
  });

  it('are packed and read by the same rule in the two shaders', () => {
    const r = src('render.js');
    expect(r).toContain('0.98 * clamp(abs(pedBk - 1.0), 0.0, 1.0) + 2.0 * floor((clamp(pedGz, -4.0, 4.0) + 4.0) * 12.0 + 0.5) + 256.0 * floor(pedTk * 15.0 + 0.5)');
    expect(PERSON_PAINT).toContain('float talk = floor(vPedBody.w / 256.0); float glance = floor((vPedBody.w - 256.0 * talk) * 0.5);');
    expect(PERSON_PAINT).toContain('talk /= 15.0; glance = glance / 12.0 - 4.0;');
  });

  it('the eyes go before the head when it turns (a head turned left looks left), no further than the eye allows', () => {
    const r = src('render.js');
    // (iB.w positive: the head turned to the figure's left, which is -x of the face: the iris goes that way)
    expect(r).toContain('float pedGz = clamp(-3.6 * iB.w, -3.3, 3.3)');
    // the iris of 5.9 mm in an eye 14.4 mm to each side stays inside it
    expect(3.3 + 1.7 / 2 + 0.8 + 5.9).toBeLessThan(14.4);
  });

  it('the lid lies over the top of the iris at rest, and the hair is never read as a flag any more', () => {
    expect(PERSON_PAINT).toContain('float lidH = (4.2 + 1.1 * s1 + 0.7 * kid) * (1.0 - 0.25 * old);');
    // (before, vPedHa.w > 0.5 meant "hangs"; now it carries the layer too)
    expect(PERSON_PAINT).toContain('float layer = floor(vPedHa.w * 0.5 + 0.01); float hang = vPedHa.w - 2.0 * layer;');
    expect(src('render.js')).toContain(`>= \${CAP.cols * CAP.rows}) + 2.0 * aMorph.z`);
  });
});

describe('the light in the skin and the glass', () => {
  it('takes the sun on the face partly as the round of the head does, with no division that could give a NaN', () => {
    expect(PERSON_FRAG_HEADER).toContain('if (sl > 1e-4) nv = mix(nv, vec3(dot(vPedSoft * inversesqrt(sl), directLight.direction))');
    const r = src('render.js');
    expect(r).toContain('varying vec3 vPedSoft;');
    expect(r).toContain('if (pedSoftL != vec3(0.0)) vPedSoft = normalMatrix * (pedYaw * (pedR * pedSoftL));');
    expect(r).toContain('if (pedKind == 1 && pedSl > 1e-4) up = mix(up,');
  });

  it('dark glasses mirror the sky: a kind of their own in the gloss', () => {
    expect(PERSON_PAINT).toContain('pedKind = 3;');
    expect(PERSON_GLOSS).toContain('if (pedKind == 3) {');
  });
});

describe('hair that hangs', () => {
  it('is kept out of the trunk and over a turned-up collar, in the frame of the trunk, with the room the clothes take', () => {
    const r = src('render.js');
    expect(r).toContain(`pedPose(\${BONE.TORSO}, vec3(0.0, 0.4, 0.0), pedRk, pedTk2, pedSk3, pedKk);`);
    expect(r).toContain(`(pedFlags & \${FEAT.COLLAR}) != 0 ? 1.0 : 0.0`);
    expect(r).toContain('sqrt(1.0 - pedUx * pedUx)'); // (pedUx is clamped to 0.98: no root of a negative number)
    expect(r).toContain('clamp(pedQ.x / (');
    expect(r).toContain(', -0.98, 0.98);');
  });

  it('moves with the step and the wind only where it hangs, and the wind is a uniform the renderer always has', () => {
    const r = src('render.js');
    expect(r).toContain('uniform vec3 uWind;');
    expect(r).toContain('uWind: uniforms.uWind || { value: new Vector3() }');
    expect(r).toContain('float pedHg = smoothstep(0.34, 1.0, pedExt.w);');
  });
});

describe('what it costs', () => {
  it('some eight hundred triangles on the full-detail figure, nothing on the levels behind', () => {
    // (10 121 before: 512 for the profile, 328 for the two layers of loose strands)
    expect(near.triangles).toBeLessThan(11000);
    expect(near.triangles - 10121).toBe(840);
    expect(mid.triangles).toBe(2117);
  });
});
