/**
 * Чижик-Пыжик: the bronze siskin of R. Gabriadze (1994) on a stone ledge in the Fontanka embankment wall by the
 * 1st Engineer Bridge, where the Fontanka leaves the Moika. Dossier: docs/style/landmarks.md §4.5.
 *
 * Facts [S:O]: the bird is 0.11 m tall; the ledge is 0.3 m wide and set into the wall ≈ 2 m below the parapet.
 * Coins thrown from the parapet lie on the ledge (landing one brings luck). Ledge length and the coins [E].
 *
 * Placement: the OSM node «Чижик-Пыжик» lies 0.3 m off the face of the wall at the head of the Fontanka (the
 * wall runs east–west there, the water is to the north), so the ledge projects from that wall face.
 *
 * Local frame: origin = on the line of the wall face, pavement level (ground 'curb'); facing 4.2: +z = out of the
 * wall over the water (azimuth 4.2°), +x = along the wall towards the east.
 * The parapet top is ≈ 1.0 above the pavement, so the ledge top is at y = −1.0.
 */
const LEDGE = { y: -1.0, w: 0.5, d: 0.3, h: 0.14 };
/** In the studio (no embankment there) the ledge would lie under the floor: the model is lifted onto a piece of
 * the wall, from the floor up to the parapet top. */
const STUDIO_LIFT = 2.5;

export const meta = {
  id: 'chizhik-pyzhik',
  name: 'Чижик-Пыжик',
  replaces: [],
  at: { e: 1240.61, n: 296.96 },
  facing: 4.2,
  ground: 'curb',
  radius: 1.5,
  height: 0.2,
  clear: [{ x: 0, z: 0.3, r: 0.6, props: ['artwork'] }],
  // the studio lifts the model by STUDIO_LIFT onto a piece of the wall (see `build`)
  studio: { detail: [0, 1.6, 0.15, 0.5, 20, 12] },
};

/** The siskin, 0.11 m tall, perched on the ledge looking out over the water, slightly turned. */
function siskin(g, k) {
  const bronze = k.mat(k.KIND.bronze, '#5A4A32');
  const rubbed = k.mat(k.KIND.gold, '#B8954E'); // the beak and head rubbed bright by hands
  g.mat(bronze);
  g.push().rotY(-20);
  const seg = g.seg(8, 5);
  // feet and legs
  for (const s of [-1, 1]) g.capsule([s * 0.008, 0, 0.004], [s * 0.007, 0.022, -0.002], 0.0025, 0.003, { segments: 4 });
  // body: tilted egg, breast forward
  g.push().at(0, 0.045, -0.004).rotX(-28);
  g.ball({ rx: 0.021, ry: 0.032, rz: 0.024, segments: seg, rings: g.seg(6, 4) });
  g.pop();
  // folded wings along the flanks
  for (const s of [-1, 1]) {
    g.push().at(s * 0.016, 0.05, -0.012).rotX(-35).rotZ(s * 8);
    g.ball({ rx: 0.006, ry: 0.026, rz: 0.016, segments: 6, rings: 4 });
    g.pop();
  }
  // tail: a thin wedge down and back
  g.push().at(0, 0.03, -0.03).rotX(-58);
  g.box({ w: 0.018, h: 0.038, d: 0.004 });
  g.pop();
  // head and beak
  g.mat(rubbed);
  g.ball({ r: 0.017, y: 0.087, z: 0.008, segments: seg, rings: g.seg(6, 4) });
  g.push().at(0, 0.085, 0.024).aim(0, -0.25, 1);
  g.lathe({ profile: [[0.006, 0], [0.003, 0.008], [0, 0.014]], segments: 6 });
  g.pop();
  g.pop();
}

export function build(k, env) {
  const g = k.geo(env);
  const granite = k.mat(k.KIND.stone, '#8F7F78');
  const coin = k.mat(k.KIND.gold, '#B9A66A');
  const silver = k.mat(k.KIND.bronze, '#8D8C86');
  if (env.studio) {
    g.push().at(0, STUDIO_LIFT, 0);
    g.mat(k.mat(k.KIND.stone, '#A8938B', { pattern: k.PATTERN.ashlar, param: 40 }));
    g.box({ w: 2.0, h: STUDIO_LIFT + 1.0, d: 0.6, y: -STUDIO_LIFT, z: -0.3 });
  }
  // the ledge: a granite block let into the wall, its front edge chamfered
  g.mat(granite);
  g.box({ w: LEDGE.w, h: LEDGE.h, d: LEDGE.d + 0.05, y: LEDGE.y - LEDGE.h, z: (LEDGE.d - 0.05) / 2 });
  if (!g.near) {
    if (env.studio) g.pop();
    return g;
  }
  g.push().at(0, LEDGE.y, 0.15);
  siskin(g, k);
  g.pop();
  // coins that stayed on the ledge (fixed, seeded by hand)
  const COINS = [[-0.17, 0.08, 0.011, 1], [-0.12, 0.21, 0.012, 0], [0.13, 0.06, 0.01, 0], [0.19, 0.19, 0.011, 1], [0.08, 0.24, 0.0095, 0], [-0.2, 0.25, 0.01, 0]];
  for (const [x, z, r, gold] of COINS) {
    g.mat(gold ? coin : silver);
    g.cyl({ r, h: 0.0018, x, y: LEDGE.y, z, sides: 8 });
  }
  if (env.studio) g.pop();
  return g;
}

export function collision(c) {
  c.box({ x: 0, z: LEDGE.d / 2, w: LEDGE.w, d: LEDGE.d, y0: LEDGE.y - LEDGE.h, y1: LEDGE.y + 0.12 });
}
