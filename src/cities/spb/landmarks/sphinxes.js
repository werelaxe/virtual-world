/**
 * Сфинксы на Университетской набережной: the two sphinxes of Amenhotep III (14th century BC, pink Aswan granite),
 * set up in 1834 on the pier by K. Thon in front of the Academy of Arts. Dossier docs/style/landmarks.md §4.2.
 *
 * Local frame: origin = the middle between the two OSM sculpture nodes (artwork «Древнеегипетский сфинкс») at the
 * head of the descent, on the pavement; +z = azimuth 150° (towards the Neva, down the stair), +x = 60° (along the
 * embankment, downstream end towards the Academy of Arts' east corner).
 *
 * The two nodes are 42.5 m apart along the embankment (the dossier's "23 m" disagrees; the mapped nodes are
 * followed): each sphinx lies on a tall granite pedestal at the outer end of its half of the pier, and they face
 * each other along the river front. Sphinx 5.24 m long, 4.5 m high with the double crown; pedestal ≈ 6.4 × 2.6 m
 * and 2.7 m high [E] with the gilt inscription on its river face. Not drawn: the griffin benches half-way down the
 * stair and the bronze lamp columns (the stair and the lamps come from the generic layers).
 */
const SPH = [{ x: 21.25, z: -0.2, face: -1 }, { x: -21.25, z: 0.1, face: 1 }];
const PED = { l: 6.4, w: 2.6, h: 2.7 };
const TEXT = 'СФИНКСЪ\nИЗЪ ДРЕВНИХЪ ѲИВЪ ВЪ ЕГИПТѢ.\nПЕРЕВЕЗЕНЪ ВЪ ГРАДЪ СВЯТАГО ПЕТРА\nВЪ 1832 ГОДУ';

export const meta = {
  id: 'sphinxes',
  name: 'Сфинксы',
  replaces: [],
  at: { e: -1389.6, n: -228.2 },
  facing: 150,
  ground: 'curb',
  radius: 26,
  height: 7.5,
  clear: SPH.map((s) => ({ x: s.x, z: s.z, r: 4, props: true })),
  flood: { color: '#FFE6C8', strength: 1.1 },
  studio: { detail: [21.25, 4, 0, 11, 30, 10] },
};

export function build(k, env) {
  const g = k.geo(env);
  const granite = k.mat(k.KIND.stone, '#A8938B', { pattern: k.PATTERN.ashlar, param: 45 });
  const polished = k.mat(k.KIND.polished, '#9A8A84');
  const aswan = k.mat(k.KIND.polished, '#A9766C');
  const bronze = k.M.bronze;
  g.flood(1.1);
  for (const s of SPH) {
    g.push().at(s.x, 0, s.z);
    // the pedestal: a plinth, the die with a moulded cornice
    g.mat(granite);
    g.box({ w: PED.l + 0.5, h: 0.45, d: PED.w + 0.5 });
    g.mat(polished);
    g.box({ w: PED.l, h: PED.h - 0.75, d: PED.w, y: 0.45 });
    g.mat(granite);
    g.box({ w: PED.l + 0.25, h: 0.3, d: PED.w + 0.25, y: PED.h - 0.3 });
    // the sphinx on top, looking along the embankment at its twin
    g.mat(aswan);
    g.push().at(0, PED.h, 0).rotY(s.face > 0 ? 90 : -90);
    // beyond the near level (600 m and more) the sphinx is a pair of blocks
    g.withLod(g.near ? 'near' : 'far', () => g.sphinx({ l: 5.24, crown: true }));
    g.pop();
    g.pop();
  }
  // the inscriptions: on the long side of each pedestal that faces the river
  if (!g.far) {
    for (const s of SPH) {
      g.text({ text: TEXT, x: s.x, y: 1.75, z: s.z + PED.w / 2 + 0.01, h: 0.13, w: PED.l - 1.2, mat: k.M.gold, font: 'serif' });
    }
  }
  return g;
}

export function collision(c) {
  for (const s of SPH) c.box({ x: s.x, z: s.z, w: PED.l + 0.5, d: PED.w + 0.5, y0: 0, y1: PED.h });
}
