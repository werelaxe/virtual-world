/**
 * The griffins of Bank Bridge and the lions of Lion Bridge (src/cities/spb/landmarks/{bank,lion}-bridge.js) sit on the
 * pedestals that the bridges layer draws at the corners of those bridges; the sphinxes of the Egyptian Bridge have corners of
 * their own, on the outline of its deck. The models cannot read the run-time anchors, so they carry their positions; this
 * test rebuilds the bridge tiles from the bake as the city does, with the shore field of the water system (it moves the
 * ends of some decks by metres), and fails when a pedestal moves, so that the sculptures never float beside it.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync, inflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildBridges } from '../src/world/bridges/build.js';
import { buildEmbankments } from '../src/world/embankments/build.js';
import { shoreField } from '../src/world/water/field.js';
import { PEDESTALS as BANK } from '../src/cities/spb/landmarks/bank-bridge.js';
import { PEDESTALS as LION } from '../src/cities/spb/landmarks/lion-bridge.js';
import { CORNERS, DECK, OSM_STATUES, meta as EGYPT, statueOf } from '../src/cities/spb/landmarks/egyptian-bridge.js';
import { sidesOf } from '../src/world/landmark/ext/south-west/chain-bridge.js';
import { BRIDGE as LOMONOSOV, PAVILIONS, deckAt } from '../src/cities/spb/landmarks/lomonosov-bridge.js';
import { PAVILION } from '../src/world/landmark/ext/south-west/tower-bridge.js';

const ROOT = fileURLToPath(new URL('../public/data/spb/', import.meta.url));

function loadTile(i, j, cache) {
  const key = `${Math.floor(i / 4)}_${Math.floor(j / 4)}`;
  if (!(key in cache)) {
    const file = `${ROOT}chunks/${key}.vwz`;
    if (!existsSync(file)) cache[key] = null;
    else {
      let b = readFileSync(file);
      try {
        b = gunzipSync(b);
      } catch {
        // the file is plain JSON already
      }
      cache[key] = JSON.parse(b.toString('utf8'));
    }
  }
  return cache[key] && cache[key].tiles[`${i}_${j}`];
}

/** Alpha of an 8-bit palette PNG (the overview image of the bake). */
function alphaOf(file) {
  const b = readFileSync(file);
  const idat = [];
  let w = 0, h = 0, trns = null;
  for (let p = 8; p < b.length; ) {
    const n = b.readUInt32BE(p), type = b.toString('latin1', p + 4, p + 8), d = b.subarray(p + 8, p + 8 + n);
    if (type === 'IHDR') {
      w = d.readUInt32BE(0);
      h = d.readUInt32BE(4);
      expect([d[8], d[9], d[12]], 'an 8-bit palette image, not interlaced').toEqual([8, 3, 0]);
    } else if (type === 'tRNS') trns = d;
    else if (type === 'IDAT') idat.push(d);
    p += n + 12;
  }
  const raw = inflateSync(Buffer.concat(idat)), out = new Uint8Array(w * h);
  let up = new Uint8Array(w), row = new Uint8Array(w);
  for (let y = 0; y < h; y++) {
    const at = y * (w + 1), f = raw[at];
    for (let x = 0; x < w; x++) {
      const a = x ? row[x - 1] : 0, c = x ? up[x - 1] : 0, u = up[x];
      let v = 0;
      if (f === 1) v = a;
      else if (f === 2) v = u;
      else if (f === 3) v = (a + u) >> 1;
      else if (f === 4) {
        const q = a + u - c, pa = Math.abs(q - a), pb = Math.abs(q - u), pc = Math.abs(q - c);
        v = pa <= pb && pa <= pc ? a : pb <= pc ? u : c;
      }
      row[x] = raw[at + 1 + x] + v;
      out[y * w + x] = trns && row[x] < trns.length ? trns[row[x]] : 255;
    }
    [up, row] = [row, up];
  }
  return { alpha: out, w, h };
}

let shore = null;
/** The shore field around a tile, cut as `cropField` of src/world/bridgesLayer.js does. */
function fieldAround(m, e0, n0) {
  if (!shore) {
    const ov = m.overview, { alpha, w, h } = alphaOf(`${ROOT}${ov.file}`);
    shore = { data: shoreField(alpha, w, h), width: w, height: h, minE: ov.minE, maxN: ov.maxN, pixel: (ov.maxE - ov.minE) / w };
  }
  const f = shore, px = f.pixel, T = m.tileSize, M = 700;
  const x0 = Math.max(0, Math.floor((e0 - M - f.minE) / px)), x1 = Math.min(f.width, Math.ceil((e0 + T + M - f.minE) / px));
  const y0 = Math.max(0, Math.floor((f.maxN - (n0 + T + M)) / px)), y1 = Math.min(f.height, Math.ceil((f.maxN - (n0 - M)) / px));
  const w = x1 - x0, h = y1 - y0, data = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data[y * w + x] = f.data[((y0 + y) * f.width + x0 + x) * 2];
  return { data, width: w, height: h, minE: f.minE + x0 * px, maxN: f.maxN - y0 * px, pixel: px };
}

/** Bridge infos of `buildBridges` for the tiles around planar (e, n). */
function bridgesAround(e, n) {
  const m = JSON.parse(readFileSync(`${ROOT}manifest.json`, 'utf8'));
  const T = m.tileSize;
  const cache = {};
  const found = [];
  const i0 = Math.floor(e / T), j0 = Math.floor(n / T);
  for (let i = i0 - 1; i <= i0 + 1; i++) {
    for (let j = j0 - 1; j <= j0 + 1; j++) {
      const tile = loadTile(i, j, cache);
      if (!tile) continue;
      const out = buildBridges(tile, { i, j, tileSize: T, curbHeight: m.curbHeight, waterLevel: m.waterLevel, lod: 'near' });
      for (const b of out.bridges) found.push(b);
    }
  }
  return found;
}

function anchorsAround(peds, kind) {
  const m = JSON.parse(readFileSync(`${ROOT}manifest.json`, 'utf8'));
  const T = m.tileSize;
  const cache = {};
  const found = [];
  const e = peds.reduce((s, p) => s + p.e, 0) / peds.length;
  const n = peds.reduce((s, p) => s + p.n, 0) / peds.length;
  const i0 = Math.floor(e / T), j0 = Math.floor(n / T);
  for (let i = i0 - 1; i <= i0 + 1; i++) {
    for (let j = j0 - 1; j <= j0 + 1; j++) {
      const tile = loadTile(i, j, cache);
      if (!tile) continue;
      const out = buildBridges(tile, { i, j, tileSize: T, curbHeight: m.curbHeight, waterLevel: m.waterLevel, lod: 'near', field: fieldAround(m, i * T, j * T) });
      for (const a of out.anchors) if (a.kind === kind) found.push({ e: a.x + i * T, n: -a.z + j * T, y: a.y, yaw: a.yaw });
    }
  }
  return found;
}

describe('sculpture of the south-west chain bridges', () => {
  for (const [name, peds, kind] of [['Bank Bridge griffins', BANK, 'griffin'], ['Lion Bridge lions', LION, 'lion']]) {
    it(`${name} stand on the pedestals of the bridges layer`, () => {
      const found = anchorsAround(peds, kind);
      for (const p of peds) {
        const hit = found.find((a) => Math.hypot(a.e - p.e, a.n - p.n) < 0.05);
        expect(hit, `pedestal at ${p.e}, ${p.n}`).toBeTruthy();
        expect(Math.abs(hit.y - p.y)).toBeLessThan(0.02);
        const d = ((((hit.yaw * 180) / Math.PI - p.away) % 360) + 540) % 360 - 180;
        expect(Math.abs(d)).toBeLessThan(2);
      }
    });
  }

  it('the corners of the Egyptian Bridge follow the outline of its deck, and the bridges layer sets no post there', () => {
    const m = JSON.parse(readFileSync(`${ROOT}manifest.json`, 'utf8')), T = m.tileSize, cache = {}, verts = [];
    const { e: e0, n: n0 } = EGYPT.at, i0 = Math.floor(e0 / T), j0 = Math.floor(n0 / T);
    let seen = 0;
    for (let i = i0 - 1; i <= i0 + 1; i++) {
      for (let j = j0 - 1; j <= j0 + 1; j++) {
        const tile = loadTile(i, j, cache);
        for (const b of (tile && tile.bridges) || []) {
          if (b.n !== 'Египетский мост') continue;
          seen++;
          for (let q = 0; q < b.p[0].length; q += 2) verts.push([i * T + b.p[0][q] / 100 - e0, j * T + b.p[0][q + 1] / 100 - n0]);
          // the axis and the camber by which the model finds the height of the deck
          expect(b.L).toBeCloseTo(DECK.L, 1);
          expect(b.rise).toBeCloseTo(DECK.rise, 2);
          expect(b.ramp).toBeCloseTo(DECK.ramp, 2);
        }
        for (const q of (tile && tile.props) || []) {
          if (q.k !== 'artwork' || q.n !== 'Сфинкс') continue;
          const p = [i * T + q.x / 100 - e0, j * T + q.y / 100 - n0];
          expect(Math.min(...OSM_STATUES.map((s) => Math.hypot(s[0] - p[0], s[1] - p[1])))).toBeLessThan(0.4);
        }
      }
    }
    expect(seen).toBeGreaterThan(0);
    for (const c of CORNERS) for (const p of c.edge) expect(Math.min(...verts.map((v) => Math.hypot(v[0] - p[0], v[1] - p[1]))), `${c.id} ${p}`).toBeLessThan(0.05);
    // the figures lie by their nodes, not at the ends of the deck
    CORNERS.forEach((c, i) => expect(Math.hypot(statueOf(c).e - OSM_STATUES[i][0], statueOf(c).n - OSM_STATUES[i][1]), c.id).toBeLessThan(0.8));
    expect(anchorsAround([{ e: e0, n: n0 }], 'sphinx')).toEqual([]);
  });

  it('no railing of the embankment bars the way onto the Egyptian Bridge', () => {
    const m = JSON.parse(readFileSync(`${ROOT}manifest.json`, 'utf8')), T = m.tileSize, cache = {};
    const { e: e0, n: n0 } = EGYPT.at, i0 = Math.floor(e0 / T), j0 = Math.floor(n0 / T);
    // the bank between the two outer corners of the deck on either side
    const banks = [[[-25.86, 22.19], [18.65, 42.79]], [[-18.77, -42.13], [26.18, -21.83]]];
    let railing = 0, inStone = 0;
    for (let i = i0 - 1; i <= i0 + 1; i++) {
      for (let j = j0 - 1; j <= j0 + 1; j++) {
        const tile = loadTile(i, j, cache);
        if (!tile) continue;
        const { segs, posts } = buildEmbankments(tile, { i, j, tileSize: T, curbHeight: m.curbHeight, waterLevel: m.waterLevel, lod: 'near' });
        for (let k = 0; k < posts.length; k += 8) {
          const e = i * T + posts[k] - e0, n = j * T - posts[k + 2] - n0;
          if (posts[k + 1] > 0 && CORNERS.some((c) => Math.hypot(e - statueOf(c).e, n - statueOf(c).n) < 1.8)) inStone++;
        }
        for (let k = 0; k < segs.length; k += 6) {
          const x = i * T + (segs[k] + segs[k + 2]) / 2 - e0, y = j * T - (segs[k + 1] + segs[k + 3]) / 2 - n0;
          if (Math.hypot(x, y) < 70) railing++;
          for (const [a, b] of banks) {
            const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
            const s = (x - a[0]) * u[0] + (y - a[1]) * u[1], d = Math.abs((x - a[0]) * u[1] - (y - a[1]) * u[0]);
            expect(s > 0.5 && s < l - 0.5 && d < 2, `railing at ${x.toFixed(1)}, ${y.toFixed(1)}`).toBe(false);
          }
        }
      }
    }
    expect(railing).toBeGreaterThan(8);
    // and no pedestal of it stands in the stone of the sphinxes
    expect(inStone).toBe(0);
  });

  it('pairs the pedestals of each side of a chain bridge across the water', () => {
    for (const peds of [BANK, LION]) {
      const sides = sidesOf(peds);
      expect(sides.length).toBe(2);
      for (const s of sides) {
        // the two of a side stand at opposite ends: their "away" directions are opposed
        const d = ((((peds[s.a].away - peds[s.b].away) % 360) + 540) % 360) - 180;
        expect(Math.abs(Math.abs(d) - 180)).toBeLessThan(5);
        expect(Math.hypot(s.out[0], s.out[1])).toBeCloseTo(1, 5);
      }
      const used = sides.flatMap((s) => [s.a, s.b]).sort();
      expect(used).toEqual([0, 1, 2, 3]);
    }
  });

  it('Lomonosov Bridge pavilions stand on the platforms of the deck outline', () => {
    const m = JSON.parse(readFileSync(`${ROOT}manifest.json`, 'utf8'));
    const T = m.tileSize;
    const [e0, n0] = LOMONOSOV.a;
    const infos = bridgesAround(e0 + LOMONOSOV.u[0] * 28, n0 + LOMONOSOV.u[1] * 28).filter((b) => b.n === LOMONOSOV.name);
    expect(infos.length).toBeGreaterThan(0);
    const b = infos[0];
    expect(Math.abs(b.L - LOMONOSOV.L)).toBeLessThan(0.05);
    expect(Math.abs(b.ax[0] - e0)).toBeLessThan(0.05);
    expect(Math.abs(b.ax[1] - n0)).toBeLessThan(0.05);
    const len = Math.hypot(b.ax[2] - b.ax[0], b.ax[3] - b.ax[1]);
    expect(Math.abs((b.ax[2] - b.ax[0]) / len - LOMONOSOV.u[0])).toBeLessThan(1e-3);
    expect(Math.abs(b.hw[0] - LOMONOSOV.hw[0])).toBeLessThan(0.05);
    expect(Math.abs(b.hw[1] - LOMONOSOV.hw[1])).toBeLessThan(0.05);
    // every corner of the four platforms is a vertex of the baked outline of the deck
    const cache = {};
    const verts = [];
    const i0 = Math.floor(e0 / T), j0 = Math.floor(n0 / T);
    for (let i = i0 - 1; i <= i0 + 1; i++) {
      for (let j = j0 - 1; j <= j0 + 1; j++) {
        const tile = loadTile(i, j, cache);
        for (const r of (tile && tile.bridges) || []) {
          if (r.n !== LOMONOSOV.name) continue;
          for (const ring of r.p) for (let k = 0; k < ring.length; k += 2) verts.push([i * T + ring[k] / 100, j * T + ring[k + 1] / 100]);
        }
      }
    }
    const nl = [-LOMONOSOV.u[1], LOMONOSOV.u[0]];
    for (const pl of LOMONOSOV.platforms) {
      for (const [s, d] of pl) {
        const e = e0 + LOMONOSOV.u[0] * s + nl[0] * d, n = n0 + LOMONOSOV.u[1] * s + nl[1] * d;
        const best = Math.min(...verts.map((v) => Math.hypot(v[0] - e, v[1] - n)));
        expect(best, `platform corner ${s}, ${d}`).toBeLessThan(0.05);
      }
    }
    // each pavilion fits on the outer edge of its platform, two on each side, deck height under them
    for (const p of PAVILIONS) {
      expect(p.len).toBeGreaterThan(PAVILION.w);
      expect(p.y).toBeCloseTo(deckAt(p.s), 6);
    }
    expect(PAVILIONS.filter((p) => p.side > 0).length).toBe(2);
    expect(PAVILIONS.filter((p) => p.side < 0).length).toBe(2);
  });
});
