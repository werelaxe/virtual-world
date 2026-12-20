// Art direction by day: colour rules of the fronts and roofs (docs/style/architecture.md 5.4, 5.6).
import { describe, it, expect } from 'vitest';
import { tagPaint, hexToRgb, buildingColors } from '../src/world/palette.js';
import { roofLook } from '../src/world/geom/roofscape.js';

const hsv = (c) => {
  const mx = Math.max(...c);
  const mn = Math.min(...c);
  return { s: mx ? (mx - mn) / mx : 0, v: mx / 255 };
};

describe('tagged wall colours', () => {
  it('keep every tagged wall under the saturation and value ceiling of 5.6', () => {
    for (const hex of ['#ff0000', '#ffff00', '#008000', '#0000ff', '#00ffff', '#808000', '#a52a2a', '#ffffff', '#ffe0a0', '#b22222', '#ffa500']) {
      const c = tagPaint(hexToRgb(hex));
      const { s, v } = hsv(c);
      expect(s, hex).toBeLessThanOrEqual(0.66);
      expect(v, hex).toBeLessThanOrEqual(0.921);
    }
  });

  it('read CSS colour names as the usual paint of their family', () => {
    const red = tagPaint(hexToRgb('#ff0000'));
    expect(red[0]).toBeGreaterThan(red[1] + 40); // still a red
    const yellow = tagPaint(hexToRgb('#ffff00'));
    expect(yellow[0]).toBeGreaterThan(yellow[2] + 60); // a warm ochre, not lemon
    expect(yellow[1]).toBeLessThan(yellow[0]);
    const blue = tagPaint(hexToRgb('#0000ff'));
    expect(blue[2]).toBeGreaterThan(blue[0]);
  });

  it('keep a believable tagged colour as it is', () => {
    expect(tagPaint(hexToRgb('#8e8a84'))).toEqual([0x8e, 0x8a, 0x84]);
    expect(tagPaint(hexToRgb('#c9a09a'))).toEqual([0xc9, 0xa0, 0x9a]);
  });

  it('paint a building tagged with a CSS name in the palette, on the street and in the yard alike', () => {
    const b = { id: 97700503, c: '#ff0000', ar: 'eclectic', era: 'historic', k: 'apartments' };
    const c = buildingColors(b, {});
    expect(hsv(c.wall).s).toBeLessThanOrEqual(0.66);
    expect(c.court).toEqual(c.wall);
  });
});

describe('roof colours', () => {
  it('fade oxide red roofs towards #9a5f4c', () => {
    let n = 0;
    let sSum = 0;
    for (let id = 1; id < 4000 && n < 40; id++) {
      const look = roofLook({ id, ar: 'eclectic', era: 'historic', rs: 'gabled', rh: 3 }, { shape: 'gabled', built: 'skeleton' });
      const c = look.srgb;
      if (!(c[0] > c[1] + 25 && c[0] > c[2] + 30)) continue;
      n++;
      sSum += hsv(c).s;
    }
    expect(n).toBeGreaterThan(10);
    // fresh minium #8a4636 has s = 0.61; the faded #9a5f4c 0.51
    expect(sSum / n).toBeLessThan(0.56);
  });
});

describe('carriage passages', () => {
  it('put a back-stair door into some passage walls, and none into the others', async () => {
    const { buildBuildings } = await import('../src/world/geom/buildings.js');
    const { SURF_SHEET } = await import('../src/world/facade/modern/consts.js');
    const STYLE = (await import('../public/data/spb/manifest.json', { with: { type: 'json' } })).default.style;
    const rc = (x0, y0, x1, y1) => [x0 * 100, y0 * 100, x1 * 100, y0 * 100, x1 * 100, y1 * 100, x0 * 100, y1 * 100];
    let withDoor = 0;
    const N = 24;
    for (let id = 1; id <= N; id++) {
      const part = (x0, x1, tn, h, extra) => ({ id: id * 10, b: id, tn, k: 'apartments', h, lv: tn === 1 ? 1 : 5, rs: 'flat', rh: 0, era: 'historic', p: [rc(x0, 120, x1, 135)], ...extra });
      const t = {
        i: 0, j: 0, ways: [],
        buildings: [{ id, k: 'apartments', h: 15, lv: 5, rs: 'flat', rh: 0, hp: 1, era: 'historic', ar: 'eclectic', p: [rc(110, 120, 150, 135)] }],
        parts: [part(110, 128, 1, 4, { wf: [[2, 4, 0, 0]] }), part(132, 150, 1, 4, { wf: [[2, 0, 0, 4]] }), part(110, 150, 2, 15, { mh: 4, wf: [[2, 0, 0, 0]] })],
      };
      const near = buildBuildings(t, { lod: 'near', style: STYLE });
      const pos = near.mesh.attributes.position;
      const surf = near.mesh.attributes.aSurf;
      let n = 0;
      for (let v = 0; v < pos.length / 3; v++) {
        if (surf[v * 4] !== SURF_SHEET) continue;
        const x = pos[v * 3];
        const y = pos[v * 3 + 1];
        const d = Math.abs(pos[v * 3 + 2]);
        // a leaf standing in one of the two side walls of the passage (x 128 or 132), inside the corridor
        if ((Math.abs(x - 128) < 0.3 || Math.abs(x - 132) < 0.3) && y < 2.3 && d > 120.5 && d < 134.5) n++;
      }
      if (n > 0) withDoor++;
    }
    // each wall gets a door with p = 0.3: about half of the passages show one, never all or none
    expect(withDoor).toBeGreaterThan(2);
    expect(withDoor).toBeLessThan(N - 2);
  });
});

describe('floor lines across party walls (README §3 rule 7)', () => {
  it('part belt A of neighbours of one height, so that no floor line runs on into the next house', async () => {
    const { planTile } = await import('../src/world/facade/plan.js');
    const STYLE = (await import('../public/data/spb/manifest.json', { with: { type: 'json' } })).default.style;
    const rc = (x0, y0, x1, y1) => [x0 * 100, y0 * 100, x1 * 100, y0 * 100, x1 * 100, y1 * 100, x0 * 100, y1 * 100];
    // a row of 16 houses 14 m wide with one wall height and storey count, touching through party walls
    const buildings = [];
    for (let i = 0; i < 16; i++) {
      buildings.push({ id: 5100 + i * 7, k: 'apartments', h: 20.3, lv: 5, rs: 'flat', rh: 0, era: 'historic', ar: 'eclectic', p: [rc(10 + i * 14, 120, 24 + i * 14, 140)], wf: [[2, 1, 0, 1]] });
    }
    const plan = planTile({ i: 0, j: 0, ways: [{ k: 'primary', pl: [0, 10700, 25000, 10700] }], buildings, parts: [] }, STYLE);
    const vs = plan.volumes.slice().sort((a, b) => a.bbox[0] - b.bbox[0]);
    expect(vs.length).toBe(16);
    let close = 0;
    for (let i = 1; i < vs.length; i++) {
      const a = vs[i - 1].stack, b = vs[i].stack;
      expect(a.beltA && b.beltA).toBeTruthy();
      expect(b.lv).toBe(5);
      if (Math.abs(a.beltA.y0 - b.beltA.y0) < 0.3) close++;
      // the ground storey stays a ground storey (architecture.md 2.1: 3.9-4.7 m and the like)
      const g = b.floors[0].y1 - b.floors[0].y0;
      expect(g).toBeGreaterThan(3.2);
      expect(g).toBeLessThan(5.8);
    }
    expect(close).toBe(0);
  });
});
