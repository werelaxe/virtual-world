/**
 * Дворцовый мост: the parts of the bridge that the bridges layer (src/world/bridgesLayer.js and
 * src/world/bridges/build.js) does not draw. Dossier docs/style/landmarks.md §3.13.
 *
 * The bridges layer already builds the deck, the steel arches, the granite piers, the railings (RAIL.PAL) and the
 * NEVALAMP lamp posts, so this model adds only the **control cabins** on the two wide middle piers, "on each wide
 * pier, at deck level, a small control cabin": a granite plinth rising from the cutwater beside the deck to
 * the deck level, a small pavilion with windows on every side (the operator watches the leaves and the channel),
 * a cornice and a low metal roof. The raised leaves are runtime state (`ctx.world.bridges.opening(name)`), which a
 * static landmark cannot show: they belong to the bridges layer.
 *
 * Local frame: origin = the middle of the bridge between the two wide piers, on the line of the OSM way;
 * +z = azimuth 233.6° (downstream, the side of the Strelka and the Kunstkamera), +x = 143.6° (along the deck
 * towards the Admiralty end). Numbers from the baked bridge (bake of 2026-12): axis (−508.69, 339.2) →
 * (−357.8, 134.82), half widths 19.80 m upstream and 8.41 m downstream of the way, the wide piers at
 * 89.53–103.53 and 156.52–170.52 m along the way; the deck stands 4.13 m and 3.88 m above the datum over them
 * (probed with `ground.heightAt`). The cabin's form, size and colours are estimates [E]: the dossier gives none.
 */
const PIERS = [{ x: -33.5, y: 4.13 }, { x: 33.5, y: 3.88 }];
const EDGE = 8.41; // the downstream deck edge, from the axis
const W = 3.8; // cabin, along the bridge
const D = 3.0; // across
const H = 2.9; // walls above the deck
const Z0 = EDGE + 0.55; // the cabin's deck-side wall (behind the railing)
const WATER = -2.6;

export const meta = {
  id: 'palace-bridge',
  name: 'Дворцовый мост',
  replaces: [],
  at: { e: -431.47, n: 234.6 },
  facing: 233.6,
  ground: 0,
  radius: 40,
  height: 9,
  flood: { color: '#FFE2BC', strength: 0.9 },
  studio: { detail: [-33.5, 6, 10.5, 12, 200, 10] },
};

function palette(k) {
  const { KIND, PATTERN } = k;
  return {
    granite: k.mat(KIND.stone, '#A8938B', { pattern: PATTERN.ashlar, param: 40 }),
    granitePlain: k.mat(KIND.stone, '#9E8A82'),
    wall: k.mat(KIND.plaster, '#C9C5B6'),
    trim: k.mat(KIND.plaster, '#E8E4D8'),
    roof: k.mat(KIND.roof, '#4C5A54'),
    door: k.mat(KIND.wood, '#3A3A34'),
    iron: k.mat(KIND.iron, '#1F2A24'),
  };
}

export function build(k, env) {
  const g = k.geo(env);
  const Q = palette(k);
  for (const p of PIERS) {
    g.push().at(p.x, 0, 0);
    cabin(g, k, Q, p.y);
    g.pop();
  }
  return g;
}

/** The plinth outline in plan: a rectangle along the deck edge with a rounded outer end (downstream). */
function plinthRing(g, grow = 0) {
  const hw = W / 2 + 0.7 + grow, z0 = EDGE - 0.3, zc = Z0 + D - 0.2, r = hw;
  const n = g.seg(14, 7, 4);
  const pts = [[-hw, z0], [hw, z0]];
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI * i) / n;
    pts.push([Math.cos(a) * r, zc + Math.sin(a) * r * 0.75]);
  }
  return pts;
}

function cabin(g, k, Q, y) {
  g.flood(0.9);
  /* -------------------------------------------------------------- granite plinth from the cutwater to the deck */
  g.mat(Q.granite);
  const ring = plinthRing(g);
  g.prism({ pts: ring, y0: WATER - 0.6, y1: y - 0.12, bottom: false });
  g.mat(Q.granitePlain);
  g.prism({ pts: plinthRing(g, 0.12), y0: y - 0.12, y1: y, bottom: false });
  if (g.near) {
    // a granite parapet round the outer end of the plinth (1957), with a gap at the deck side
    const pr = plinthRing(g, -0.05).slice(2);
    g.sweep({ path: pr, profile: [[0, 0], [0, 0.9], [-0.15, 1.0], [-0.4, 1.0], [-0.55, 0.9], [-0.55, 0]], y, closed: false, caps: true });
    // a moulded band a little below the deck, where the cornice of the bridge runs
    g.sweep({ path: plinthRing(g, 0).slice(2), profile: [[0, 0], [0.12, 0.1], [0.12, 0.35], [0, 0.45]], y: y - 1.1, closed: false, caps: true });
  }

  /* -------------------------------------------------------------- the cabin */
  const zc = Z0 + D / 2;
  g.mat(Q.granitePlain);
  g.box({ w: W + 0.2, h: 0.45, d: D + 0.2, y, z: zc });
  g.mat(Q.wall);
  g.box({ w: W, h: H - 0.45, d: D, y: y + 0.45, z: zc, open: 'b' });
  // windows on every side: a dark pane proud of the wall in a white frame, the deck side has the door instead
  const wy = y + 1.15, wh = 1.25;
  const faces = [
    { deg: 0, half: D / 2, w: W, n: 2 }, // downstream
    { deg: 90, half: W / 2, w: D, n: 1 }, // towards the Admiralty end
    { deg: -90, half: W / 2, w: D, n: 1 }, // towards the Strelka end
    { deg: 180, half: D / 2, w: W, n: 1, door: true }, // the deck side
  ];
  for (const f of faces) {
    g.push().at(0, 0, zc).rotY(f.deg);
    const ww = f.door ? 1.0 : f.n > 1 ? 1.15 : 1.4;
    const xs = f.door ? [0.8] : f.n > 1 ? [-0.85, 0.85] : [0];
    for (const x of xs) {
      g.mat({ ...k.M.glass, aux: g.litAux(0.9) });
      g.box({ w: ww, h: wh, d: 0.04, x, y: wy, z: f.half });
      if (!g.far) {
        g.mat(Q.trim);
        if (g.near) {
          g.box({ w: ww + 0.2, h: 0.1, d: 0.1, x, y: wy - 0.1, z: f.half + 0.03 });
          g.box({ w: ww + 0.2, h: 0.1, d: 0.08, x, y: wy + wh, z: f.half + 0.02 });
          for (const s of [-1, 1]) g.box({ w: 0.08, h: wh, d: 0.08, x: x + s * (ww / 2 + 0.02), y: wy, z: f.half + 0.02 });
          g.box({ w: 0.05, h: wh, d: 0.06, x, y: wy, z: f.half + 0.02 });
          g.box({ w: ww, h: 0.05, d: 0.06, x, y: wy + wh * 0.62, z: f.half + 0.02 });
        }
      }
    }
    if (f.door) {
      g.mat(Q.door);
      g.box({ w: 0.85, h: 2.05, d: 0.06, x: -0.75, y: y + 0.45, z: f.half });
      if (g.near) {
        g.mat(Q.trim);
        g.box({ w: 1.05, h: 0.12, d: 0.1, x: -0.75, y: y + 2.5, z: f.half + 0.02 });
        for (const s of [-1, 1]) g.box({ w: 0.1, h: 2.05, d: 0.08, x: -0.75 + s * 0.48, y: y + 0.45, z: f.half + 0.02 });
      }
    }
    g.pop();
  }
  // corner pilasters, cornice and the low hipped roof
  g.mat(Q.trim);
  if (g.near) {
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.box({ w: 0.28, h: H - 0.45, d: 0.28, x: sx * (W / 2 - 0.1), y: y + 0.45, z: zc + sz * (D / 2 - 0.1) });
    g.sweep({ path: k.rectPath(W, D).map(([x, z]) => [x, z + zc]), closed: true, y: y + H - 0.3, profile: [[0, 0], [0.06, 0.05], [0.08, 0.15], [0.2, 0.22], [0.26, 0.3], [0, 0.3]] });
  } else {
    g.box({ w: W + 0.4, h: 0.3, d: D + 0.4, y: y + H - 0.3, z: zc });
  }
  g.mat(Q.roof);
  g.wedge({ w: W + 0.5, h: 0.75, d: D + 0.5, y: y + H, z: zc, hip: 0.9 });
  if (g.near) {
    // a little lantern-vent and a flagstaff socket on the ridge, and the iron weather vane
    g.mat(Q.iron);
    g.cyl({ r: 0.04, h: 1.3, y: y + H + 0.6, z: zc, segments: 6 });
    g.ball({ r: 0.09, y: y + H + 1.95, z: zc, segments: 8, rings: 5 });
  }
}

/** The cabin blocks; its plinth carries a floor at the deck level, so people can stand by the door. */
export function collision(c) {
  for (const p of PIERS) {
    c.box({ x: p.x, z: Z0 + D / 2, w: W + 0.2, d: D + 0.2, y0: p.y, y1: p.y + H + 0.75 });
  }
}
