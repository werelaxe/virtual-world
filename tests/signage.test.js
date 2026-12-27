import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { sdfFromAlpha } from '../src/world/signage/sdf.js';
import { defaultMetrics, CHARSET, FACES, ICONS, cellUv } from '../src/world/signage/glyphs.js';
import { layout, fitLine, wrap, translit, parseAddress, splitStreetName, sameStreet, signText, wordsFor, caseOf, charIndex, SIGN_POI } from '../src/world/signage/text.js';
import { Frame, BodyWriter, GlyphWriter, MAT, VIS, LIT, MODE } from '../src/world/signage/writer.js';
import { plateOutline, plateSize, drawPlateA, drawLanternB, drawPlateC, drawFlag, drawAwning, drawSign, COLORS } from '../src/world/signage/build.js';
import { plateType, onPetrogradSide } from '../src/cities/spb/signs.js';
import { wayTier, placeTile, plaqueFacts, plaqueDateLine } from '../src/world/signage/place.js';
import { rng } from '../src/core/rng.js';
import { drawDoorHours, drawHoursPlate, drawDoorCard, drawOpenSign, drawAllDay, drawMenuCase, menuRows, drawTub, drawBoard, drawShutter, glassWords, boardWords } from '../src/world/signage/shopfront.js';

const ROOT = new URL('..', import.meta.url).pathname;
const M = defaultMetrics();

describe('signage: distance field', () => {
  it('is above the middle inside, below outside, about the middle on the edge', () => {
    const W = 32;
    const a = new Uint8Array(W * W);
    for (let y = 8; y < 24; y++) for (let x = 8; x < 24; x++) a[y * W + x] = 255;
    const d = sdfFromAlpha(a, W, W, 6);
    expect(d[16 * W + 16]).toBeGreaterThan(200);
    expect(d[2 * W + 2]).toBeLessThan(40);
    const edge = d[16 * W + 8];
    expect(Math.abs(edge - 128)).toBeLessThan(40);
    // monotonic from the centre outwards
    expect(d[16 * W + 12]).toBeGreaterThan(d[16 * W + 8]);
    expect(d[16 * W + 8]).toBeGreaterThan(d[16 * W + 4]);
  });
});

describe('signage: atlas metrics', () => {
  it('gives every face and icon its own cells inside the atlas', () => {
    const n = CHARSET.length;
    expect(M.faces.length).toBe(FACES.length);
    M.faces.forEach((f, i) => expect(f.base).toBe(i * n));
    const cells = Object.values(M.icons).map((i) => i.cell);
    expect(new Set(cells).size).toBe(ICONS.length);
    for (const c of cells) expect(c).toBeGreaterThanOrEqual(FACES.length * n);
    expect(Math.max(...cells)).toBeLessThan(M.cols * M.rows);
    expect(M.width * M.height).toBeLessThanOrEqual(2048 * 2560);
    const uv = cellUv(M, M.cols + 1);
    expect(uv[0]).toBeCloseTo(1 / M.cols);
    expect(uv[1]).toBeCloseTo(M.cell / M.height);
  });
  it('knows every letter of a Russian sign', () => {
    for (const ch of 'АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдежзийклмнопрстуфхцчшщъыьэюя№«»') expect(charIndex(ch)).toBeGreaterThanOrEqual(0);
    expect(charIndex('ё')).toBeGreaterThanOrEqual(0);
  });
});

describe('signage: text', () => {
  it('lays out at the cap height asked for', () => {
    const l = layout(M, 'НЕВСКИЙ', { face: 0, cap: 0.085 });
    expect(l.cells.length).toBe(7);
    expect(l.cap).toBe(0.085);
    expect(l.em).toBeCloseTo(0.085 / M.faces[0].cap);
    expect(l.w).toBeCloseTo(7 * 0.6 * l.em);
    const sp = layout(M, 'А Б', { face: 0, cap: 0.1 });
    expect(sp.cells.length).toBe(2);
  });
  it('fits a line by squeezing, then shrinking, and refuses when it cannot', () => {
    const nat = layout(M, 'РЕКИ ФОНТАНКИ', { face: 0, cap: 0.085 });
    const sq = fitLine(M, 'РЕКИ ФОНТАНКИ', { face: 0, cap: 0.085, maxW: nat.w * 0.9 });
    expect(sq.cap).toBe(0.085);
    expect(sq.sx).toBeLessThan(1);
    expect(sq.w).toBeLessThanOrEqual(nat.w * 0.9 + 1e-9);
    const sh = fitLine(M, 'РЕКИ ФОНТАНКИ', { face: 0, cap: 0.085, maxW: nat.w * 0.5, minCap: 0.03 });
    expect(sh.cap).toBeLessThan(0.085);
    expect(sh.w).toBeLessThanOrEqual(nat.w * 0.5 * 1.001);
    expect(fitLine(M, 'РЕКИ ФОНТАНКИ', { face: 0, cap: 0.085, maxW: nat.w * 0.5, minCap: 0.08 })).toBeNull();
  });
  it('wraps at spaces', () => {
    expect(wrap('М. В. Ломоносову и его ученикам', 12)).toEqual(['М. В.', 'Ломоносову и', 'его ученикам']);
  });
  it('transliterates like the city plates', () => {
    expect(translit('Боровая улица')).toBe('BOROVAYA ULITSA');
    expect(translit('Итальянская')).toBe('ITALYANSKAYA');
    expect(translit('Невский проспект')).toBe('NEVSKY PROSPEKT');
    expect(translit('Щербаков')).toBe('SHCHERBAKOV');
  });
  it('parses addresses', () => {
    expect(parseAddress('Невский проспект, 28')).toMatchObject({ street: 'Невский проспект', number: '28', n: 28 });
    expect(parseAddress('Садовая улица, 50Б литЯ')).toMatchObject({ number: '50Б', litera: 'Я', n: 50 });
    expect(parseAddress('Александровский парк, 4 к6 литБ')).toMatchObject({ street: 'Александровский парк', number: '4', korpus: '6', litera: 'Б' });
    expect(parseAddress('Мытнинская набережная, 7/5')).toMatchObject({ number: '7/5', n: 7 });
    expect(parseAddress('улица Академика Павлова, 11 соор1')).toMatchObject({ number: '11', extra: 'соор1' });
    expect(parseAddress('Невский проспект')).toBeNull();
    expect(parseAddress(undefined)).toBeNull();
  });
  it('sets the proper name large and the type word small (street.md 3.2)', () => {
    expect(splitStreetName('Невский проспект')).toMatchObject({ name: 'НЕВСКИЙ', type: 'ПРОСПЕКТ', latin: 'NEVSKY PROSPEKT', short: 'ПР. НЕВСКИЙ' });
    expect(splitStreetName('набережная реки Фонтанки')).toMatchObject({ name: 'РЕКИ ФОНТАНКИ', type: 'НАБЕРЕЖНАЯ' });
    expect(splitStreetName('переулок Гривцова')).toMatchObject({ name: 'ГРИВЦОВА', type: 'ПЕРЕУЛОК', short: 'ПЕР. ГРИВЦОВА' });
    expect(splitStreetName('7-я линия В.О.')).toMatchObject({ name: '7-я ЛИНИЯ', type: 'В.О.' });
    expect(splitStreetName('Большой проспект П.С.')).toMatchObject({ name: 'БОЛЬШОЙ', type: 'ПРОСПЕКТ П.С.' });
    expect(splitStreetName('улица Рубинштейна').short).toBe('УЛ. РУБИНШТЕЙНА');
    expect(splitStreetName('площадь Искусств')).toMatchObject({ name: 'ИСКУССТВ', type: 'ПЛОЩАДЬ' });
    expect(sameStreet('Невский  проспект', 'невский проспект')).toBe(true);
  });
  it('says what the shop is, in the local words', () => {
    const r = rng('t', 1);
    expect(signText({ k: 'shop:bakery', n: 'Буше' }, r)).toEqual({ text: 'Буше', named: true });
    expect(signText({ k: 'amenity:pharmacy' }, r)).toEqual({ text: 'АПТЕКА', named: false });
    expect(signText({ k: 'shop:clothes', n: 'ООО «Ромашка и партнёры»' }, r).named).toBe(false);
    expect(wordsFor('amenity:fast_food')).toContain('ШАВЕРМА');
    expect(wordsFor('amenity:fast_food')).not.toContain('ШАУРМА');
    expect(SIGN_POI.test('amenity:cafe')).toBe(true);
    expect(SIGN_POI.test('amenity:bench')).toBe(false);
    expect(caseOf('кофейня', 'title')).toBe('Кофейня');
    expect(caseOf('ВкусВилл', 'title')).toBe('ВкусВилл');
  });
});

describe('signage: writers', () => {
  it('frames are right-handed: r × up = n', () => {
    const f = new Frame([0, 0, 0], [0.6, 0, -0.8], [0.8, 0, 0.6]);
    const r = f.r;
    const u = f.u;
    const c = [r[1] * u[2] - r[2] * u[1], r[2] * u[0] - r[0] * u[2], r[0] * u[1] - r[1] * u[0]];
    expect(c[0]).toBeCloseTo(f.n[0]);
    expect(c[2]).toBeCloseTo(f.n[2]);
    const s = f.sub(1, 2, 0, Math.PI / 2);
    expect(s.r[0]).toBeCloseTo(f.n[0]);
    expect(s.r[2]).toBeCloseTo(f.n[2]);
  });
  it('writes prism fronts that face the reader', () => {
    const bw = new BodyWriter();
    const f = new Frame([0, 0, 0], [1, 0, 0], [0, 0, 1]);
    bw.frame(f).color([10, 20, 30]).info(MAT.ENAMEL);
    bw.prism(plateOutline(0.75, 0.365, true), 0.02, 0.032, { sides: false });
    const d = bw.data();
    const P = d.attributes.position;
    let front = 0;
    for (let t = 0; t < d.index.length; t += 3) {
      const [a, b, c] = [d.index[t] * 3, d.index[t + 1] * 3, d.index[t + 2] * 3];
      const e1 = [P[b] - P[a], P[b + 1] - P[a + 1]];
      const e2 = [P[c] - P[a], P[c + 1] - P[a + 1]];
      if (e1[0] * e2[1] - e1[1] * e2[0] > 0) front++;
    }
    expect(front).toBe(d.index.length / 3);
    expect(d.attributes.normal[2]).toBe(127);
  });
  it('outlines the arched plate counter-clockwise, with the arch on top', () => {
    const o = plateOutline(0.75, 0.365, true);
    let a = 0;
    for (let k = 0; k < o.length; k++) {
      const p = o[k];
      const q = o[(k + 1) % o.length];
      a += p[0] * q[1] - q[0] * p[1];
    }
    expect(a).toBeGreaterThan(0);
    const top = Math.max(...o.map((p) => p[1]));
    expect(top).toBeCloseTo(0.365 + 0.06, 3);
    expect(Math.max(...o.map((p) => p[0]))).toBeCloseTo(0.375, 3);
  });
  it('stacks volumetric letters in layers, back first', () => {
    const gw = new GlyphWriter(M);
    const l = layout(M, 'КАФЕ', { face: 0, cap: 0.3 });
    gw.line(new Frame([0, 0, 0], [1, 0, 0], [0, 0, 1]), l, 0, 3, 0.08, { col: [255, 255, 255], layers: 4, depth: 0.06 });
    const d = gw.data();
    expect(d.count).toBe(16);
    expect(d.iPos[2]).toBeCloseTo(0.02);
    expect(d.iPos[3 * 3 + 2]).toBeCloseTo(0.08);
    expect(d.iInfo[0]).toBe(1); // side layer
    expect(d.iInfo[3 * 4]).toBe(0); // the face
  });
  it('writes the light behind dark letters before the letters, so that it never veils them', () => {
    const gw = new GlyphWriter(M);
    const line = layout(M, 'БАНК', { face: 0, cap: 0.3 });
    drawSign(new BodyWriter(), gw, M, new Frame([0, 0, 0], [1, 0, 0], [0, 0, 1]), 3, { kind: 'letters', line, col: [120, 20, 20], side: [90, 16, 16], lit: LIT.NIGHT, halo: true, wall: [200, 190, 170], layers: 3, depth: 0.05 });
    const d = gw.data();
    const modes = Array.from({ length: d.count }, (_, k) => d.iInfo[k * 4]);
    expect(modes.filter((m) => m === MODE.HALO).length).toBe(4);
    expect(modes.lastIndexOf(MODE.HALO)).toBeLessThan(modes.indexOf(MODE.SIDE));
    expect(modes[modes.length - 1]).toBe(MODE.FILL);
  });
});

describe('signage: plates (street.md 3)', () => {
  const street = splitStreetName('Боровая улица');
  it('type A: name plate 0.75 wide, number plate under it, arch on top', () => {
    const bw = new BodyWriter();
    const gw = new GlyphWriter(M);
    const f = new Frame([0, 3.2, 0], [1, 0, 0], [0, 0, 1]);
    const h = drawPlateA(bw, gw, M, f, { street, number: '28', sub: 'ЛИТ. А' });
    const d = bw.data();
    expect(d.bounds[3] - d.bounds[0]).toBeCloseTo(0.75, 2);
    expect(d.bounds[4]).toBeCloseTo(3.2 + 0.36 + 0.03 + 0.365 + 0.06, 2);
    expect(h).toBeCloseTo(0.36 + 0.03 + 0.365 + 0.06, 3);
    expect(d.bounds[5]).toBeLessThan(0.05); // stands at most a few cm off the wall
    const s = plateSize('A', M, { street, number: '28' });
    expect(s.w).toBeCloseTo(0.75, 3);
    expect(s.h).toBeCloseTo(h, 3);
    const g = gw.data();
    // БОРОВАЯ + УЛИЦА + BOROVAYA ULITSA + 28 + ЛИТ. А + the ship
    expect(g.count).toBe(7 + 5 + 14 + 2 + 5 + 1);
  });
  it('type A: wider body for a long name, never letters below 0.065', () => {
    const long = splitStreetName('набережная канала Грибоедова');
    const s = plateSize('A', M, { street: long, number: '' });
    expect(s.w).toBeGreaterThan(0.75);
    const l = fitLine(M, long.name, { face: 0, cap: 0.085, maxW: s.w - 0.09, minCap: 0.065, minSx: 0.8 });
    expect(l).not.toBeNull();
    expect(l.cap).toBeGreaterThanOrEqual(0.065);
  });
  it('type B lantern: the number on both prism faces and on the panel, the name on the arc', () => {
    const bw = new BodyWriter();
    const gw = new GlyphWriter(M);
    drawLanternB(bw, gw, M, new Frame([0, 0, 0], [1, 0, 0], [0, 0, 1]), { street: splitStreetName('Большая Морская улица'), number: '12' });
    const d = bw.data();
    expect(d.bounds[3] - d.bounds[0]).toBeCloseTo(0.46, 2);
    expect(d.bounds[4]).toBeCloseTo(0.52, 2);
    expect(gw.data().count).toBe(2 * 2 + 5 + 2 + 'БОЛЬШАЯ МОРСКАЯ'.replace(/ /g, '').length);
  });
  it('type C: name and number side by side, abbreviated type word', () => {
    const bw = new BodyWriter();
    const gw = new GlyphWriter(M);
    const h = drawPlateC(bw, gw, M, new Frame([0, 0, 0], [1, 0, 0], [0, 0, 1]), { street: splitStreetName('улица Рубинштейна'), number: '7' });
    expect(h).toBeCloseTo(0.22);
    const d = bw.data();
    expect(d.bounds[3] - d.bounds[0]).toBeLessThan(0.9 + 0.29 + 0.01);
  });
  it('plate type shares follow the table', () => {
    const count = (opts) => {
      const c = {};
      for (let k = 0; k < 4000; k++) {
        const t = plateType(rng('share', k), opts) || 'none';
        c[t] = (c[t] || 0) + 1;
      }
      return c;
    };
    const core = count({ tier: 'C', soviet: false, petro: false, historic: true });
    expect(core.A / 4000).toBeGreaterThan(0.7);
    expect(core.B / 4000).toBeGreaterThan(0.04);
    const sov = count({ tier: 'E', soviet: true, petro: false, historic: false });
    expect(sov.D / 4000).toBeGreaterThan(0.5);
    const petro = count({ tier: 'C', soviet: false, petro: true, historic: true });
    expect(petro.C / 4000).toBeGreaterThan(core.C / 4000 * 1.6);
  });
  it('tiers (street.md 2.1)', () => {
    expect(wayTier({ k: 'primary', n: 'Невский проспект' }, 500)).toBe('A');
    expect(wayTier({ k: 'primary', n: 'Невский проспект' }, 3000)).toBe('B');
    expect(wayTier({ k: 'residential', n: 'улица Рубинштейна', ln: 2 }, 2000)).toBe('C');
    expect(wayTier({ k: 'service' }, 0)).toBe('D');
    expect(wayTier({ k: 'tertiary', ln: 4 }, 0)).toBe('B');
    expect(onPetrogradSide(-1000, 2500)).toBe(true);
    expect(onPetrogradSide(500, -500)).toBe(false);
  });
});

describe('signage: flags and awnings', () => {
  it('a flag waves and shows only on holidays; an awning is built open and shut', () => {
    const bw = new BodyWriter();
    drawFlag(bw, new Frame([0, 3, 0], [1, 0, 0], [0, 0, 1]), { flag: true, vis: VIS.HOLIDAY });
    const d = bw.data();
    const inf = d.attributes.aInfo;
    let waving = 0;
    let holiday = 0;
    for (let k = 0; k < inf.length; k += 4) {
      if (inf[k + 2] > 0) waving++;
      if (inf[k + 3] === VIS.HOLIDAY) holiday++;
    }
    expect(waving).toBeGreaterThan(0);
    expect(holiday).toBeGreaterThan(0);
    const bw2 = new BodyWriter();
    const gw = new GlyphWriter(M);
    drawAwning(bw2, gw, M, new Frame([0, 0, 0], [1, 0, 0], [0, 0, 1]), { w: 2, top: 3.3, proj: 1.1, slope: 0.4, col: COLORS.navy, scallop: true, text: 'КАФЕ', fg: [255, 255, 255] });
    const a = bw2.data().attributes.aInfo;
    const vis = new Set();
    for (let k = 0; k < a.length; k += 4) vis.add(a[k + 3]);
    expect(vis.has(VIS.AWNING_OPEN)).toBe(true);
    expect(vis.has(VIS.AWNING_SHUT)).toBe(true);
    // lowest edge of the open awning at least 2.3 above the pavement
    const P = bw2.data().attributes.position;
    let low = Infinity;
    for (let k = 0; k < P.length; k += 3) if (a[(k / 3) * 4 + 3] === VIS.AWNING_OPEN) low = Math.min(low, P[k + 1]);
    expect(low).toBeGreaterThan(2.3 + 0.15 - 0.2);
  });
});

const CHUNK = `${ROOT}public/data/spb/chunks/0_-1.vwz`;
describe.skipIf(!existsSync(CHUNK))('signage: a real tile (Nevsky at the Kazan Cathedral)', async () => {
  const { facadeZones } = await import('../src/world/facade/zones.js');
  const manifest = JSON.parse(readFileSync(`${ROOT}public/data/spb/manifest.json`, 'utf8'));
  const chunk = JSON.parse(gunzipSync(readFileSync(CHUNK)));
  const tile = chunk.tiles['2_-2'];
  const zones = facadeZones(tile, manifest.style);
  const out = placeTile(tile, zones, { metrics: M, tileSize: 250, density: 1, debug: true });

  it('hangs a plate on every addressed building', () => {
    const ids = new Set(tile.buildings.filter((b) => b.ad).map((b) => b.id));
    const got = new Set(out.items.filter((i) => i.k === 'plate').map((i) => i.id));
    let have = 0;
    for (const id of ids) if (got.has(id)) have++;
    expect(have / ids.size).toBeGreaterThan(0.8);
    // every one with a street front
    for (const id of ids) {
      if (zones.walls.some((w) => w.bid === id && w.kind === 'street' && !w.blank && w.base < 0.6)) expect(got.has(id)).toBe(true);
    }
    expect(out.items.some((i) => i.k === 'plate' && /НЕВСКИЙ ПРОСПЕКТ/.test(i.t))).toBe(true);
  });
  it('puts shop signs from the Poi data', () => {
    expect(out.stats.signs).toBeGreaterThan(20);
    const names = new Set((tile.pois || []).map((p) => p.n).filter(Boolean));
    const signs = out.items.filter((i) => i.k === 'sign');
    const fromData = signs.filter((s) => [...names].some((n) => n.toUpperCase() === s.t.toUpperCase()));
    expect(fromData.length).toBeGreaterThan(10);
  });
  it('never covers a window, door or arch with a plate or plaque', () => {
    for (const r of out.rects) {
      if (r.k !== 'plate' && r.k !== 'plaque' && r.k !== 'heritage') continue;
      const w = zones.walls[r.wi];
      // the last-resort pier may overlap the surrounds of the openings beside it by 0.15
      const m = r.k === 'plate' ? 0.2 : 0.04;
      expect(w.isFree(r.u0 + m, r.u1 - m, r.y0 + 0.01, r.y1 - 0.01)).toBe(true);
      expect(r.y0).toBeGreaterThan(0.15 + (r.k === 'plate' ? 2.4 : 1.0));
    }
  });
  it('never hangs a plate set across belt A (the belt would hide the number)', () => {
    let n = 0;
    for (const r of out.rects) {
      if (r.k !== 'plate') continue;
      const b = zones.walls[r.wi].beltA;
      if (b) expect(r.y0 >= b.y1 - 0.011 || r.y1 <= b.y0 + 0.011).toBe(true);
      n++;
    }
    expect(n).toBeGreaterThan(10);
  });
  it('keeps signs in the sign band and out of each other', () => {
    const signs = out.rects.filter((r) => r.k === 'sign');
    for (const s of signs) {
      const w = zones.walls[s.wi];
      expect(w.signBand).not.toBeNull();
      expect(s.y1 - s.y0).toBeLessThanOrEqual(0.62 + 1e-6);
      for (const t of signs) {
        if (t === s || t.wi !== s.wi) continue;
        expect(s.u1 <= t.u0 + 1e-6 || t.u1 <= s.u0 + 1e-6).toBe(true);
      }
    }
  });
  it('is deterministic and builds valid buffers', () => {
    const again = placeTile(tile, zones, { metrics: M, tileSize: 250, density: 1 });
    expect(again.body.triangles).toBe(out.body.triangles);
    expect(again.glyphs.count).toBe(out.glyphs.count);
    expect(Array.from(again.glyphs.iPos.slice(0, 30))).toEqual(Array.from(out.glyphs.iPos.slice(0, 30)));
    const P = out.body.attributes.position;
    for (let k = 0; k < P.length; k++) expect(Number.isFinite(P[k])).toBe(true);
    const n = P.length / 3;
    for (let k = 0; k < out.body.index.length; k++) expect(out.body.index[k]).toBeLessThan(n);
    for (let k = 0; k < out.glyphs.iPos.length; k++) expect(Number.isFinite(out.glyphs.iPos[k])).toBe(true);
    // places the whole real tile again and checks every vertex: ~1 s idle, ~2.1 s with all cores busy
  }, 30000);
  it('density 0 keeps the plates and the Poi signs but drops the invented things', () => {
    const lean = placeTile(tile, zones, { metrics: M, tileSize: 250, density: 0 });
    expect(lean.stats.plates).toBe(out.stats.plates);
    expect(lean.stats.invented).toBe(0);
    expect(lean.stats.stair).toBe(0);
    expect(lean.body.triangles).toBeLessThan(out.body.triangles);
  });
  it('dresses the shop doors of a real street: hours, cards, mats, and nothing of it on the low preset (street.md 4.5)', () => {
    const s = out.stats;
    // a tile of Nevsky: most shop doors say when the shop is open, on the sheet of the door or on a plate
    expect(s.shopHours + s.shopPlates).toBeGreaterThan(15);
    expect(s.shopHours).toBeGreaterThan(5);
    expect(s.shopPlates).toBeGreaterThan(2);
    expect(s.shopCards).toBeGreaterThan(4);
    expect(s.shopMats).toBeGreaterThan(4);
    expect(s.shopWords).toBeGreaterThan(2);
    // boards on the pavement are against the rules of street.md 4.1: few
    expect(s.shopBoards).toBeLessThan(8);
    // the small things are close things: the far part of the tile grows by little
    const low = placeTile(tile, zones, { metrics: M, tileSize: 250, density: 0.4 });
    for (const k of Object.keys(low.stats)) if (/^shop[A-Z]/.test(k)) expect(low.stats[k]).toBe(0);
    // the plates beside the doors stand clear of every opening
    for (const r of out.rects) {
      if (r.k !== 'misc') continue;
      const w = zones.walls[r.wi];
      for (const g of w.ground) {
        if (g.type !== 'shop' && g.type !== 'shopdoor') continue;
        expect(r.u0 < g.u1 && r.u1 > g.u0 && r.y0 < g.y1 && r.y1 > g.y0).toBe(false);
      }
    }
    // flowers stand in the tubs only in the warm months: winter builds no more than summer
    const winter = placeTile(tile, zones, { metrics: M, tileSize: 250, density: 1, summer: false });
    expect(winter.stats.shopTubs).toBeLessThanOrEqual(s.shopTubs);
    expect(winter.stats.shopHours).toBe(s.shopHours);
  }, 30000);
});

describe('what follows the clock at a shop door (writer.js hours, shopfront.js)', () => {
  const code = { o: 8, c: 10 }; // 10:00-22:00
  it('adds the hours of the shop to the light and the visibility byte, the classes stay in the low bits', () => {
    const bw = new BodyWriter();
    bw.fadeClass = 1;
    bw.frame(new Frame([0, 0, 0], [1, 0, 0], [0, 0, 1])).hours(code).info(MAT.PLASTIC, LIT.OPEN, 0, VIS.SHOP_SHUT);
    bw.rect(-1, 1, -1, 1, 0);
    bw.hours(null).info(MAT.PLASTIC, LIT.NIGHT, 0, VIS.ALWAYS);
    bw.rect(-1, 1, -1, 1, 0);
    const I = bw.data().attributes.aInfo;
    expect(I[1] % 8).toBe(LIT.OPEN);
    expect(I[1] >> 3).toBe(code.c);
    expect(I[3] % 8).toBe(VIS.SHOP_SHUT);
    expect((I[3] >> 3) & 1).toBe(1);
    expect(I[3] >> 4).toBe(code.o);
    expect(I[16 + 1]).toBe(LIT.NIGHT);
    expect(I[16 + 3]).toBe(8);
    for (let k = 0; k < I.length; k++) expect(I[k]).toBeLessThan(256);
  });
  it('draws both sides of the door card and shows one by the hours', () => {
    const bw = new BodyWriter();
    const gw = new GlyphWriter(M);
    drawDoorCard(bw, gw, M, new Frame([0, 1.5, 0], [1, 0, 0], [0, 0, 1]), { code });
    const g = gw.data();
    const vis = [];
    for (let k = 0; k < g.count; k++) vis.push(g.iInfo[k * 4 + 3] % 8);
    expect(vis.filter((v) => v === VIS.SHOP_OPEN).length).toBe(7);
    expect(vis.filter((v) => v === VIS.SHOP_SHUT).length).toBe(7);
    for (let k = 0; k < g.count; k++) expect(g.iInfo[k * 4 + 3] >> 4).toBe(code.o);
    // the writers are clean afterwards
    expect(bw.hb).toEqual([0, 0]);
    expect(gw.hb).toEqual([0, 0]);
  });
  it('builds every thing of the kit with finite vertices and words of the charset', () => {
    const bw = new BodyWriter();
    const gw = new GlyphWriter(M);
    const f = new Frame([3, 0.15, -4], [0.6, 0, 0.8], [0.8, 0, -0.6]);
    const r = rng('test.shopfront');
    drawDoorHours(gw, M, f, { days: 'ежедневно', open: '10:00', close: '22:00', all: false, note: 'без выходных' });
    drawHoursPlate(bw, gw, M, f, { w: 0.3, h: 0.4, style: 1, name: 'Кофейня', days: 'ежедневно', hours: '08:00–23:00', note: 'без выходных' });
    drawOpenSign(bw, gw, M, f, { code, ring: [45, 107, 255], col: [255, 59, 48] });
    drawAllDay(bw, gw, M, f, { col: [24, 165, 88], fg: [246, 244, 238] });
    drawMenuCase(bw, gw, M, f, { frame: [42, 36, 32], code, lit: true, rows: menuRows(r, 7) });
    drawTub(bw, f, { s: 0.4, h: 0.45, round: false, plant: 'thuja', ph: 1.1, col: [58, 44, 34], leaf: [47, 74, 42], bloom: [194, 55, 122] });
    drawTub(bw, f, { s: 0.4, h: 0.45, round: true, plant: 'flowers', ph: 1.1, col: [58, 44, 34], leaf: [47, 74, 42], bloom: [194, 55, 122] });
    drawTub(bw, f, { s: 0.4, h: 0.45, round: true, plant: 'ball', ph: 1.1, col: [58, 44, 34], leaf: [47, 74, 42], bloom: [194, 55, 122] });
    drawBoard(bw, gw, M, f, { code, lines: boardWords('amenity:cafe')[0], col: [30, 33, 31], fg: [241, 239, 232], frame: [107, 74, 46] });
    drawShutter(bw, f, { w: 2, h: 2.6, depth: 0.14, col: [184, 188, 190], code });
    const b = bw.data();
    const P = b.attributes.position;
    for (let k = 0; k < P.length; k++) expect(Number.isFinite(P[k])).toBe(true);
    const N = b.attributes.normal;
    for (let k = 0; k < N.length; k += 3) expect(Math.abs(N[k]) + Math.abs(N[k + 1]) + Math.abs(N[k + 2])).toBeGreaterThan(60);
    expect(b.triangles).toBeLessThan(700);
    for (const k of ['amenity:cafe', 'shop:gift', 'shop:bakery', 'craft:electronics_repair']) {
      for (const word of glassWords(k)) for (const ch of word) expect(charIndex(ch)).toBeGreaterThanOrEqual(0);
    }
    expect(glassWords('amenity:bank')).toBe(null);
    expect(boardWords('amenity:bank')).toBe(null);
    expect(menuRows(rng('m', 1), 7).length).toBe(7);
  });
});

describe('signage: heritage plaques (street.md 5.2)', () => {
  it('prints an exact year as it is and never an approximate one', () => {
    expect(plaqueFacts({ yr: 1834, ys: 2 })).toEqual({ year: '1834 г.', century: 'XIX', arcs: [] });
    expect(plaqueFacts({ yr: 1834 }).year).toBe('1834 г.'); // a named building without a source code
    expect(plaqueFacts({ yr: 1834, ys: 4 }).year).toBe('1834 г.');
    // a registry year or one taken from a range: only its century, and only far from the turn of one
    expect(plaqueFacts({ yr: 1860, ys: 5 })).toEqual({ year: 'XIX в.', century: 'XIX', arcs: [] });
    expect(plaqueFacts({ yr: 1795, ys: 6 })).toEqual({ year: '', century: '', arcs: [] });
    expect(plaqueFacts({ yr: 1910, ys: 8 }).century).toBe('');
    expect(plaqueFacts({ yr: 1826, ys: 7 }).century).toBe('XIX');
    expect(plaqueFacts({ yr: 1880, ys: 5 }).century).toBe('');
    expect(plaqueFacts({}).year).toBe('');
  });

  it('names the architect, the first one when there are several', () => {
    const f = plaqueFacts({ yr: 1900, ys: 2, arc: 'Ф. М. Вержбицкий' });
    expect(plaqueDateLine(f.year, f.arcs)).toEqual(['1900 г., арх. Ф. М. Вержбицкий']);
    const g = plaqueFacts({ yr: 1795, ys: 5, arc: 'Г. М. Барч; А. И. Лидериц' });
    expect(g.arcs).toEqual(['Г. М. Барч', 'А. И. Лидериц']);
    expect(plaqueDateLine(g.year, g.arcs)).toEqual(['арх. Г. М. Барч и др.']);
    expect(plaqueDateLine('', [])).toEqual([]);
  });
});
