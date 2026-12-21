/**
 * Мраморный дворец (Antonio Rinaldi, 1768–1785) on the Palace Embankment, with the equestrian Alexander III by
 * Paolo Trubetskoy (1909; here since 1994) in its east court. Dossier docs/style/landmarks.md §4.2.
 *
 * Local frame: origin in the middle of the OSM outline of relation 969622; +z = azimuth 331° (the Neva front),
 * +x = 241°; the east court opens towards −x.
 *
 * The outline and its small courts are followed as mapped. The only palace here not painted: a ground floor of
 * rough pinkish-grey granite `#9A8F8C`; two upper floors (12.5 m) of bluish-grey stone `#B0A8A0` tied by flat
 * Corinthian pilasters of pink Tivdia marble `#B58D86` with white capitals; vases on the parapet. On the court
 * side an attic with a clock and two statues [S:W]. Heights [E]: cornice 20.5 m, parapet to 22 m.
 */
const ID = -969622;
const PLINTH = 0.5, G = 7.0, U1 = 7.0, U2 = 5.5;
const WALL = PLINTH + G + U1 + U2; // 20
const CORNICE = WALL + 0.9;
const ALEX = { x: -45.6, z: 4.0 };

export const meta = {
  id: 'marble-palace',
  name: 'Мраморный дворец',
  replaces: [ID],
  at: { e: 613.4, n: 682.4 },
  facing: 331,
  ground: 'curb',
  radius: 62,
  height: 26,
  clear: [{ x: ALEX.x, z: ALEX.z, r: 5, props: true }],
  flood: { color: '#FFF0DC', strength: 0.65 }, // unpainted grey stone, not one of the brilliantly lit (life.md 10.2): at 1 it read white
  studio: { detail: [-45.6, 4, 4, 16, 80, 8] },
};

function area2(r) {
  let a = 0;
  for (let i = 0; i < r.length; i++) {
    const p = r[i], q = r[(i + 1) % r.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a;
}

function plan(env) {
  const o = env && env.outline ? env.outline(ID) : null;
  if (!o || !o.ring || o.ring.length < 4) return { ring: [[44.8, 37.5], [43.8, -33.8], [-33.8, -38.6], [-43.6, 38.2]], holes: [] };
  const s = Math.sign(area2(o.ring));
  const holes = (o.holes || []).map((h) => (Math.sign(area2(h)) === s ? h.slice().reverse() : h));
  return { ring: o.ring, holes };
}

export function build(k, env) {
  const g = k.geo(env);
  const granite = k.mat(k.KIND.stone, '#9A8F8C', { pattern: k.PATTERN.rustic, param: 70 });
  const stone = k.mat(k.KIND.stone, '#B0A8A0', { pattern: k.PATTERN.ashlar, param: 50 });
  const pink = k.mat(k.KIND.marble, '#B58D86');
  const white = k.M.marbleOf('#E8E4DA');
  const roof = k.M.roof('#6E7478');
  const { ring, holes } = plan(env);
  const W = { w: 1.5, h: 3.2, sill: 1.1, surround: { type: 'architrave', w: 0.18, mat: white }, bars: [2, 4], lit: 0.3, trimMat: white };
  const storeys = [
    { h: G, mat: granite, window: { ...W, h: 3.0, sill: 1.8, head: 'round', surround: false }, belt: { h: 0.5, proj: 0.25, mat: white } },
    { h: U1, mat: stone, window: { ...W, h: 3.6, sill: 1.2, pediment: g.near ? 'cornice' : false } },
    { h: U2, mat: stone, window: { ...W, h: 2.3, sill: 1.0 } },
  ];
  g.flood(1);
  g.facade({
    path: ring,
    closed: true,
    y: 0,
    bay: 4.6,
    plinth: { h: PLINTH, proj: 0.15, mat: granite },
    storeys,
    trimMat: white,
    order: g.near ? { order: 'corinthian', type: 'pilaster', d: 0.85, from: 1, to: 2, mat: pink, capMat: white } : undefined,
    cornice: { h: 0.9, proj: 0.7, mat: white },
    parapet: g.far ? undefined : { type: 'solid', h: 1.1, mat: stone },
  });
  for (const h of holes) {
    if (g.far) {
      g.wall({ path: h, closed: true, h: CORNICE, mat: stone });
      continue;
    }
    g.facade({ path: h, closed: true, y: 0, bay: 4.4, storeys: storeys.map((s) => ({ ...s, belt: undefined })), trimMat: white, cornice: { h: 0.5, proj: 0.3 } });
  }
  g.mat(roof).flood(0.3);
  g.prism({ pts: ring, holes, y0: CORNICE - 0.1, y1: CORNICE + 0.3, sides: false, bottom: false });
  g.flood(1);
  // vases along the river front parapet
  if (g.near) {
    g.mat(white);
    const front = ring.reduce((best, a, i) => {
      const b = ring[(i + 1) % ring.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return a[1] > 30 && b[1] > 30 && len > (best ? best.len : 0) ? { a, b, len } : best;
    }, null);
    if (front) {
      const n = 12;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const x = front.a[0] + (front.b[0] - front.a[0]) * t, z = front.a[1] + (front.b[1] - front.a[1]) * t;
        g.push().at(x, CORNICE + 1.1, z - 0.3);
        g.vase({ h: 1.3 });
        g.pop();
      }
    }
  }
  // the clock attic over the court side, with two statues
  g.push().at(-11.2, CORNICE, 5.5).rotY(-90);
  g.mat(stone);
  g.box({ w: 13, h: 3.6, d: 2.4, z: -1.0 });
  g.mat(white);
  g.box({ w: 13.4, h: 0.4, d: 2.7, y: 3.6, z: -1.0 });
  if (!g.far) {
    g.clock({ r: 1.0, x: 0, y: 1.9, z: 0.21, numerals: 'roman' });
    for (const sx of [-5.6, 5.6]) {
      g.push().at(sx, 4.0, -1.0);
      g.figure({ h: 2.4, female: sx > 0, robe: 'long' });
      g.pop();
    }
  }
  g.pop();
  alexander(g, k);
  return g;
}

/** Alexander III by Trubetskoy: a heavy rider on a massive short-legged horse standing square, head down. */
function alexander(g, k) {
  g.push().at(ALEX.x, 0, ALEX.z).rotY(-90);
  g.mat(k.mat(k.KIND.polished, '#8E4A45'));
  g.box({ w: 2.6, h: 2.4, d: 5.6 });
  g.mat(k.M.statueBronze);
  g.push().at(0, 2.4, 0);
  if (g.far) {
    g.box({ w: 1.0, h: 2.2, d: 3.6 });
    g.box({ w: 0.8, h: 1.4, d: 0.8, y: 2.2, z: -0.2 });
  } else {
    g.scale(1.25, 1, 1.0);
    // the emperor heavy and still, in the long uniform coat with the fur cap, the full beard
    g.rider({ h: 2.0, pose: { base: 'stand', neck: -25 }, rider: { robe: 'coat', coatLen: 0.32, fur: true, headdress: 'cap', beard: 'long', hair: 'short', build: 'heroic', detail: 'high', seed: 29 } });
  }
  g.pop();
  g.pop();
}

export function collision(c, env) {
  const { ring, holes } = plan(env);
  c.ring(ring, 0, CORNICE);
  for (const h of holes) c.ring(h, 0, CORNICE, { inside: true });
  c.floor(ring, CORNICE + 0.3, holes);
  c.box({ x: ALEX.x, z: ALEX.z, w: 5.6, d: 2.6, deg: -90, y0: 0, y1: 2.4 });
}
