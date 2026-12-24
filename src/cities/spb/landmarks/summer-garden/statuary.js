/**
 * Летний сад: the statues, groups, busts and vases along the alleys (91 mapped positions), each built from its own
 * dossier record (`statues.js`) as carved in `specs.js`: a goddess is not a philosopher, Saturn is not Flora.
 *
 * The budget. A kit statue walked up to costs 7-14 thousand triangles at the near level, a bust 2-4 thousand, a group
 * up to 30 thousand. The garden exceeds the 300 000 cap of one model. So the statues are
 * split into landmark models by alley (`GROUPS`, one file `summer-garden-statues-<key>.js` each), anchored at
 * the middle of their statues with their own radius: the landmark system makes near only those close by and in
 * view, within its budget of near triangles in view, and shows the others at their mid level. The fence stays in
 * `summer-garden.js`. A sculpted statue (`sculpt` in its spec: Ceres, Flora and others) is drawn from the files in `sculpts/`
 * (landmark/sculpt.js) and has a model of its own; its spec keeps the kit figure for when a file cannot be had. A sculpted
 * bust (Trajan, Camilla and others) is the same, on the socle measured on its photograph with the name cut into it (`socle`).
 *
 * Levels: near = the carved statue (kit figure detail 'high', the drapery of carving.js, every attribute, the
 * carved pedestal); mid = the same pose at the kit's low detail (about 700-900 triangles: the silhouette, which also
 * throws the shadow and stands in the water mirror), the pedestal as blocks, the big attributes (supports, lion,
 * bow); far = a pedestal block and a 36-triangle silhouette.
 *
 * Winter: from about 20 October to the second half of April every statue and bust stands, pedestal and all, in a tall
 * pale grey plank case (dossier SETTING.winter; `plankCase`). The build draws the cases instead of the marble when `env.dayOfYear` falls in that
 * season (`winterOf`); `meta.seasons` names the two days, and the landmark system builds the models again when the
 * day of the world crosses one of them.
 *
 * The trellis walls: every statue stands on the alley side in front of the green lattice, turned to the alley it
 * belongs to (the yaw column of `STATUES`: pairs at the mouth of an alley look out of it at the square, toed in
 * 12 degrees; pairs along a run look at each other across it; a bust in a mapped bay looks out of the bay; the
 * philosophers look at the Crown fountain). The positions go out as `meta.anchors` (kind 'statue', with the
 * pedestal's footprint and the way the statue looks); the vegetation keeps the trapezoid in front of each of them
 * free of trellis, taking a wall that crosses it round the statue's back (vegetation/classify.js `statueZones`,
 * `clearZone`). tests/landmark.garden-fit.test.js checks all 91 on the baked tiles.
 *
 * Local frame: the frame of `summer-garden.js` (same facing), shifted to the group's middle.
 */
import { STATUE_INFO } from './statues.js';
import { STATUES } from './plan.js';
import { SPECS } from './specs.js';
import { hipWrap, backFall, leafSkirt, strap, belt, headItem, chestItem, handItem, placeItem, snake, bustMantle } from './carving.js';
import { drawFigure, drawBust } from '../../../../world/landmark/kit/figure/index.js';
import { Finish, tube } from '../../../../world/landmark/kit/figure/mesh.js';
import { cascade, hangAxis } from '../../../../world/landmark/kit/figure/drapery.js';
import { POSES, wings, figure as kitFigure, bust as kitBust } from '../../../../world/landmark/kit/sculpture.js';
import { frameOf, toWorld } from '../../../../world/landmark/frame.js';
import { drawSculpt, sculptFiles } from '../../../../world/landmark/sculpt.js';
import { socleMesh, SOCLE } from './socle.js';

/** The anchor and facing of summer-garden.js (the frame the dossier's x, z are in). */
const SG = { at: { e: 1031.27, n: 909.42 }, facing: 335.71, ground: 'curb' };
export { STATUES };
const YAW = STATUES.map((s) => s[4]);

/** The statues of the alleys: neighbours along one alley stay together, so the near level comes in for the stretch the player walks. */
const ALLEYS = [
  { key: 'a', name: 'Главная аллея у Невской ограды', ids: [61, 62, 64, 65, 71, 72, 77, 78, 85, 88, 89] },
  { key: 'b', name: 'Главная аллея, северная часть', ids: [45, 50, 57, 59] },
  // a sculpted statue has a model of its own: its files, its distances (`nearTo`) and its cross-fade
  { key: 'ceres', name: 'Церера', ids: [43] },
  { key: 'flora', name: 'Флора', ids: [49] },
  { key: 'vertumnus', name: 'Вертумн', ids: [41] },
  { key: 'pomona', name: 'Помона', ids: [42] },
  { key: 'truth', name: 'Истина', ids: [35] },
  { key: 'sincerity', name: 'Искренность', ids: [36] },
  { key: 'architecture', name: 'Архитектура', ids: [54] },
  { key: 'navigation', name: 'Мореплавание', ids: [55] },
  { key: 'justice', name: 'Правосудие', ids: [31] },
  { key: 'c', name: 'Главная аллея, середина', ids: [26, 27, 32, 38] },
  { key: 'd', name: 'Главная аллея, южный конец', ids: [0, 1, 2, 3] },
  { key: 'e', name: 'Философы и «Похищение сабинянки»', ids: [39, 44, 46, 52, 53, 56, 60] },
  { key: 'f', name: 'Аллея у Лебяжьей канавки, север', ids: [63, 70, 79, 80, 86] },
  { key: 'g', name: 'Аллея у Лебяжьей канавки', ids: [40, 48, 51, 58] },
  { key: 'h', name: 'Аллея у Лебяжьей канавки, юг', ids: [15, 17, 18, 21, 22, 23, 28, 29, 30, 33, 34] },
  { key: 'i', name: 'Восточная часть сада, юг', ids: [4, 5, 8, 9, 11, 12, 16] },
  { key: 'j', name: 'У Летнего дворца', ids: [68, 69, 73, 75, 83, 84, 90] },
  { key: 'k', name: 'Аллея у ограды, к Летнему дворцу', ids: [66, 67, 74, 76, 81, 82] },
  { key: 'l', name: 'Главная аллея, южная часть', ids: [6, 7, 10, 13, 19, 20, 24, 25] },
];

/** A bust with `sculpt: '<name>'` in specs.js: that line is all it takes, the bust leaves its alley and gets a group of its own here (and wants its model file `summer-garden-statues-<name>.js`). */
const ownModel = (i) => SPECS[i].k === 'b' && Boolean(SPECS[i].sculpt);

/** The statue models: key, name, the dossier indices they draw; one file `summer-garden-statues-<key>.js` each. An alley whose last bust got a model of its own is gone from the list, and its file with it. */
export const GROUPS = [
  ...ALLEYS.map((g) => ({ ...g, ids: g.ids.filter((i) => !ownModel(i)) })).filter((g) => g.ids.length),
  ...STATUE_INFO.map((r, i) => i).filter(ownModel).map((i) => ({ key: SPECS[i].sculpt, name: STATUE_INFO[i].name, ids: [i] })),
];

/* -------------------------------------------------------------------------------------------- season */

const WINTER = { coverFrom: 297, uncoverTo: 111 };

/**
 * Whether the cases are on for a build: `env.dayOfYear` (1..365) in the cold season (cases on about 20 October,
 * off in the second half of April: SETTING.winter of the dossier, the middle of each week of work). The landmark
 * system passes the day of the world (src/world/landmark/build.js); without one the marble shows; `env.winter`
 * forces it.
 */
export function winterOf(env) {
  if (env && typeof env.winter === 'boolean') return env.winter;
  const d = env && env.dayOfYear;
  if (!Number.isFinite(d)) return false;
  return d >= WINTER.coverFrom || d <= WINTER.uncoverTo;
}

/* ------------------------------------------------------------------------------------------ materials */

/** Materials of the statues and their pedestals. */
export function mats(k) {
  const K = k.KIND;
  return {
    marble: k.mat(K.marble, '#ECE9E1'),
    die: k.mat(K.stone, '#D8D4CA'),
    // the same white as the statues on them, a shade greyer (measured on the photographs named in carvedPedestal)
    carved: k.mat(K.marble, '#DEDBD4'),
    granite: k.mat(K.polished, '#9C847C'),
    graniteDark: k.mat(K.polished, '#7A6460'),
    graniteBrown: k.mat(K.stone, '#6E4E46'),
    granitePink: k.mat(K.polished, '#9A7A70'),
    graniteGrey: k.mat(K.polished, '#8E8B87'),
    cut: k.mat(K.marble, '#B9B2A6'),
    iron: k.mat(K.iron, '#2A2C2B'),
    leaf: ['#4A6B34', '#5D8040', '#3A562C'].map((c) => k.mat(K.flat, c)),
    petal: k.mat(K.flat, '#D9628F'),
    blade: ['#4B2A2C', '#5A3A30'].map((c) => k.mat(K.flat, c)),
    case: k.mat(K.wood, '#BDBEB8', { pattern: k.PATTERN.planks, param: 13 }),
    caseLid: k.mat(K.wood, '#7E807C', { pattern: k.PATTERN.planks, param: 15 }),
  };
}

/* ------------------------------------------------------------------------------------------ pedestals */

/** A square moulding (lathe with four sides) from half-width profile `[[a, y], ...]`. */
function sq(g, prof) {
  g.lathe({ profile: prof.map(([a, y]) => [a * Math.SQRT2, y]), sides: 4, crease: 20 });
}

/** A rose of a festoon, or an apple (`fruit`); in mm on the face of the die. */
function bloom(g, x, y, z, r, fruit) {
  if (fruit || !g.near) return g.ball({ x, y, z, rx: r * 1.05, ry: r, rz: r * 0.9, segments: g.seg(9, 5), rings: g.seg(5, 3) });
  g.push().at(x, y, z);
  g.ball({ rx: r * 0.86, ry: r * 0.86, rz: r * 0.6, segments: g.seg(8, 5), rings: g.seg(4, 3) });
  for (let i = 0; i < 6; i++) {
    g.push().rotZ(i * 60 + y);
    g.ball({ x: r * 0.58, z: r * 0.56, rx: r * 0.5, ry: r * 0.32, rz: r * 0.22, segments: g.seg(7, 4), rings: g.seg(4, 3) });
    g.pop();
  }
  g.ball({ z: r * 0.72, r: r * 0.29, segments: g.seg(8, 5), rings: g.seg(4, 3) });
  g.pop();
}

/** The relief on the front of a carved die, in mm (`carvedPedestal`), the face of the die at z = 0. */
function carving(g, kind) {
  const y = 555;
  if (kind === 'rosette' || kind === 'shell') {
    g.push().at(0, y, 0).rotX(90);
    if (kind === 'rosette') {
      g.lathe({ profile: [[1, 0], [88, 4], [94, 13], [58, 24], [1, 20]], segments: g.seg(40, 16), lobes: 8, lobeDepth: 0.2 });
      g.ball({ y: 22, rx: 24, ry: 16, rz: 24, segments: g.seg(10, 5), rings: g.seg(4, 3) });
    } else g.at(0, 0, 48).rotY(180).lathe({ profile: [[1, 0], [122, 3], [114, 18], [1, 34]], sweep: 180, start: -90, segments: g.seg(44, 18), lobes: 18, lobeDepth: 0.12 });
    g.pop();
  } else if (kind === 'spray' || kind === 'spray-left') {
    // Justice and Mercy, from Commons «Аллея у Гербового фонтана - panoramio.jpg»: a low wide spray, two thirds of the die across, four round fruits
    // heaped in the middle, leaves behind them and thin twigs that run out to both sides; the two pedestals are mirror images
    g.push().at(kind === 'spray' ? 4 : -4, y - 14, 0).scale(kind === 'spray' ? 1 : -1, 1, 1);
    const leaf = (x, q, turn, len, wide = 0.2) => { g.push().at(x, q, 3).rotZ(turn); g.ball({ x: len * 0.5, rx: len * 0.54, ry: len * wide, rz: 11, segments: g.seg(9, 5), rings: g.seg(5, 3) }); if (g.near) g.tube({ path: [[0, 0, 9], [len * 0.5, 0, 12.5], [len, 0, 4]], radii: [2.6, 2.4, 1] }); g.pop(); };
    for (const [x, q, turn, len, wide] of [[26, 30, 36, 104, 0.25], [50, 8, 7, 112, 0.21], [42, -26, -28, 100, 0.24], [-18, 30, 143, 108, 0.24], [-38, -6, 183, 100, 0.24], [-26, -40, 215, 88, 0.26], [2, 44, 80, 66, 0.3]]) leaf(x, q, turn, len, wide);
    if (!g.mid) for (const [x, q, turn, len, curl] of [[60, 34, 28, 112, 1], [-58, 26, 158, 122, -1], [66, -24, -8, 104, -1], [-52, -30, 196, 98, 1]]) {
      // a twig: it leaves the bunch straight and ends in a curl
      const path = [], n = g.near ? 9 : 5; let a = turn * Math.PI / 180, u = x, v = q;
      for (let k = 0; k <= n; k++) { path.push([u, v, 8 - 4 * k / n]); a += curl * (0.1 + 1.9 * (k / n) ** 3) * 9 / n * 0.42; u += Math.cos(a) * len / n; v += Math.sin(a) * len / n; }
      g.tube({ path, radii: path.map((_, k) => 6 - 3.4 * k / n) });
    }
    g.ball({ z: -6, rx: 74, ry: 58, rz: 22, segments: g.seg(12, 6), rings: g.seg(6, 4) });
    for (const [x, q, z, r] of [[4, 34, 22, 36], [54, -8, 20, 38], [-40, -14, 18, 36], [12, -52, 15, 29]]) {
      g.ball({ x, y: q, z, rx: r * 1.04, ry: r, rz: r * 0.92, segments: g.seg(16, 6), rings: g.seg(9, 3) });
      if (g.near) g.push().at(x + r * 0.2, q - r * 0.42, z + r * 0.78).ball({ rx: r * 0.17, ry: r * 0.17, rz: r * 0.13, segments: 6, rings: 3 }).pop();      // the eye of the fruit
    }
    g.pop();
  } else {
    // a swag between two studs with its ends hanging: of flowers, of fruit, or of cloth
    const cloth = kind === 'swag', fruit = kind === 'fruit';
    for (const side of [-1, 1]) {
      g.push().scale(side, 1, 1);
      g.ball({ x: 178, y: 650, z: 6, r: 20, segments: g.seg(10, 5), rings: g.seg(5, 3) });
      g.tube({ path: [[174, 646, 9], [152, 568, 9], [108, 509, 18], [0, 483, 17]], radii: cloth ? [10, 20, 30, 33] : [6, 10, 24, 34] });
      g.tube({ path: [[175, 645, 4], [192, 603, 3], [204, 557, 6]], radii: cloth ? [8, 15, 17] : [6, 9, 8] });
      if (!g.mid) g.tube({ path: [[172, 645, 6], [137, 624, 6], [113, 592, 4]], radii: [5, 9, 6] });
      if (!cloth) {
        bloom(g, 109, 520, fruit ? 26 : 29, 29, fruit);
        bloom(g, 70, 461, fruit ? 27 : 32, 28, fruit);
        bloom(g, 56, 515, fruit ? 30 : 35, 32, fruit);
        if (fruit && g.near) for (const [x, q, r] of [[24, 470, 24], [88, 488, 20], [140, 552, 17], [28, 522, 22], [201, 566, 15]]) bloom(g, x, q, 26, r, true);
      }
      g.pop();
    }
    if (!cloth) bloom(g, 0, 481, fruit ? 36 : 47, 42, fruit);
  }
}

/**
 * The carved pedestal of the main alley: a tall plain base block, stepped mouldings, a slim die with a relief on its
 * front and a projecting cap. Proportions in mm from the frontal photograph of Ceres of 2019; the same pedestal stands
 * under every statue photographed by the fountains of the alley (docs/style/landmarks.md 3.16).
 * `top`: half the width of the last step, under the slab of the statue. Returns its height.
 */
function carvedPedestal(g, m, h, relief, top = 280) {
  g.push().mat(m.carved).flood(0.5);
  g.scale(0.001, h / 900, 0.001);
  const profile = g.near ? [
    [319, 0], [319, 196], [310, 207], [304, 207], [304, 294], [291, 303],
    [272, 310], [264, 331], [252, 339], [252, 349], [239, 354],
    [239, 725], [248, 730], [248, 743], [258, 747], [263, 759],
    [278, 769], [278, 780], [305, 788], [305, 802], [top + 24, 829], [top + 14, 838],
    [top + 14, 847], [top, 868], [top, 900], [0, 900],
  ] : [[319, 0], [319, 200], [304, 207], [304, 295], [239, 353], [239, 735], [305, 789], [305, 805], [top, 850], [top, 900], [0, 900]];
  sq(g, profile);
  if (!g.far && relief) {
    const first = g.nv;
    carving(g.at(0, 0, 239), relief);
    // shade (and the dirt of the years) where the carving meets its ground: under the trees and in the even
    // floodlight nothing else tells the two apart
    for (let i = first; i < g.nv; i++) {
      const z = g.local([g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]])[2];
      const open = Math.min(1, 0.5 + Math.max(0, z) / 30);          // only the foot of it: shade all over a small flat relief reads as a hole in the die
      g.col[i * 4 + 3] = Math.round(255 * open);
      for (let c = 0; c < 3; c++) g.col[i * 4 + c] = Math.round(g.col[i * 4 + c] * (0.74 + 0.26 * open));
    }
  }
  g.pop();
  return h;
}

/** Draw a pedestal on the origin; returns the height of its top. */
function pedestal(g, m, type, h, o = {}) {
  if (type === 'carved') return carvedPedestal(g, m, h, o.carve, o.top);
  if (type === 'drum') {
    g.mat(h > 1 ? m.die : m.granite).flood(0.5);
    const r = h > 1 ? 0.5 : 0.62;
    g.lathe({ profile: [[r + 0.06, 0], [r + 0.06, 0.08], [r, 0.12], [r - 0.02, h - 0.1], [r + 0.03, h - 0.05], [r + 0.04, h], [0, h]], segments: g.seg(24, 12, 6), crease: 40 });
    return h;
  }
  if (type === 'low') {
    g.mat(m.graniteDark).flood(0.5);
    const w = o.w || 0.9;
    g.box({ w: w + 0.08, d: (o.d || w) + 0.08, h: 0.08 });
    if (g.far) g.box({ w, d: o.d || w, h: h - 0.08, y: 0.08 });
    else sq(g, [[w / 2, 0.08], [w / 2, h - 0.06], [w / 2 + 0.02, h - 0.03], [w / 2 + 0.02, h], [0, h]]);
    return h;
  }
  if (type === 'high') {
    g.mat(m.granite).flood(0.5);
    g.box({ w: 1.7, d: 1.15, h: 0.25 });
    g.box({ w: 1.45, d: 0.95, h: h - 0.45, y: 0.25 });
    g.box({ w: 1.6, d: 1.08, h: 0.2, y: h - 0.2 });
    return h;
  }
  // a square die: white marble (die) or polished granite (granite)
  g.mat(type === 'granite' ? m.granite : m.die).flood(0.5);
  const w = 0.74;
  if (g.far || g.mid) {
    g.box({ w: w + 0.24, d: w + 0.24, h: 0.24 });
    g.box({ w, d: w, h: h - 0.42, y: 0.24 });
    g.box({ w: w + 0.18, d: w + 0.18, h: 0.18, y: h - 0.18 });
    return h;
  }
  g.box({ w: w + 0.26, d: w + 0.26, h: 0.1, open: 'b' });
  sq(g, [[w / 2 + 0.1, 0.1], [w / 2 + 0.1, 0.15], [w / 2 + 0.05, 0.2], [w / 2 + 0.02, 0.23], [w / 2, 0.25], [w / 2, h - 0.2], [w / 2 + 0.03, h - 0.17], [w / 2 + 0.03, h - 0.15], [w / 2 + 0.08, h - 0.09], [w / 2 + 0.1, h - 0.06], [w / 2 + 0.1, h], [0, h]]);
  return h;
}

/** The statue's own marble plinth (square or octagonal); returns its height. */
function ownPlinth(g, kind, w) {
  const h = 0.11;
  if (kind === 'oct') g.lathe({ profile: [[w * 0.56, 0], [w * 0.56, h * 0.75], [w * 0.53, h], [0, h]], sides: 8, crease: 20 });
  else sq(g, [[w / 2, 0], [w / 2, h * 0.78], [w / 2 - 0.015, h], [0, h]]);
  return h;
}

/** Height of the block a bust stands on, and of the socle between the two. */
const BLOCK = { pillar: 1.6, granite: 1.4, block: 1.0 };
const socleOf = (s) => (s.socle === false ? 0 : s.socle ? (s.socle.h ?? SOCLE.h) : 0.3);
/** Height of the top of a pedestal of any kind. */
const topOf = (s) => (s.k === 'b' ? BLOCK[s.ped] + socleOf(s) : s.ped[1]);

/** The socle of a sculpted bust as measured on its photograph, the name cut into the plinth. */
function socle(g, m, o) {
  const S = { ...SOCLE, ...o }, { pos, nrm, idx } = socleMesh(S, g.near ? 5 : g.mid ? 2 : 0), first = g.nv;
  g.push().at(0, S.h, 0);
  for (let i = 0; i < pos.length; i += 3) g.vert(pos[i], pos[i + 1], pos[i + 2], nrm[i], nrm[i + 1], nrm[i + 2]);
  for (let i = 0; i < idx.length; i += 3) g.tri(first + idx[i], first + idx[i + 1], first + idx[i + 2]);
  g.pop();
  // Roman capitals across the plinth: the dirt of the years stands in the cuts
  if (g.near && S.text) g.text({ text: S.text, h: S.h * S.plinth * 0.6, w: S.w * 0.94, x: 0, y: S.h * S.plinth * 0.2, z: S.w / 2 - 0.0112, mat: m.cut, align: 'center', font: 'serif' });
}

/** One flute of a pillar in the plane z = 0: a half round channel `r` wide to each side of `x` from `y0` to `y1`, closed by a round end above and below; returns its outline for the hole in the face. */
function flute(g, x, y0, y1, r, deep) {
  const n = 6, P = Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI, c = -Math.cos(a), s = Math.sin(a); return [x + c * r, s * r, -s * deep]; });
  for (let i = 0; i < n; i++) {
    const [a, u, p] = P[i], [b, v, q] = P[i + 1];
    g.quad([a, y0, p], [b, y0, q], [b, y1, q], [a, y1, p]);
    g.quad([a, y1, p], [b, y1, q], [b, y1 + v, 0], [a, y1 + u, 0]);
    g.quad([a, y0 - u, 0], [b, y0 - v, 0], [b, y0, q], [a, y0, p]);
  }
  return [...P.map(([a, u]) => [a, y1 + u, 0]).reverse(), ...P.map(([a, u]) => [a, y0 - u, 0])];
}

/** The pillar of ЛС-17 as the museum photographs show it: a slender white shaft with two flutes at each corner of every face, a moulded capital, a grey-veined slab in two steps. */
function flutedPillar(g, m, H) {
  const a = 0.132, y1 = H - 0.17;
  g.mat(m.die).flood(0.5);
  if (g.far) {
    g.box({ w: 2 * a, d: 2 * a, h: y1 });
    g.box({ w: 0.34, d: 0.34, h: H - y1, y: y1 });
    return;
  }
  if (!g.near) {
    g.box({ w: 0.34, d: 0.34, h: 0.12 });
    g.box({ w: 2 * a, d: 2 * a, h: y1 - 0.12, y: 0.12 });
    g.box({ w: 0.34, d: 0.34, h: 0.12, y: y1 });
    g.box({ w: 0.25, d: 0.25, h: 0.05, y: H - 0.05 });
    return;
  }
  sq(g, [[0.17, 0], [0.17, 0.08], [0.16, 0.09], [0.155, 0.11], [a + 0.006, 0.125], [a, 0.14]]);
  for (let f = 0; f < 4; f++) {
    g.push().rotY(f * 90).at(0, 0, a);
    const holes = [-0.104, -0.064, 0.064, 0.104].map((x) => flute(g, x, 0.23, y1 - 0.07, 0.0145, 0.012));
    g.face([[-a, 0.14, 0], [a, 0.14, 0], [a, y1, 0], [-a, y1, 0]], { holes });
    g.pop();
  }
  sq(g, [[a, y1], [a + 0.012, y1 + 0.004], [a + 0.012, y1 + 0.012], [a + 0.004, y1 + 0.018], [a + 0.01, y1 + 0.036], [a + 0.022, y1 + 0.046], [a + 0.026, y1 + 0.056], [0.168, y1 + 0.056], [0.168, H - 0.052], [0.165, H - 0.047], [0.126, H - 0.045], [0.124, H - 0.002], [0.121, H], [0, H]]);
}

/**
 * The top of a granite block under a measured socle, in the kinds the museum photographs show (`cap` of the spec, else by turns): a cap with a round edge over a narrower die, the same with a step on it, a slab sloped off on all sides.
 * The cap is 1.35 to 1.5 times as wide as the plinth on it: a wider block makes the bust a toy on a table.
 */
const CAPS = {
  roll: (a, H) => [[a - 0.03, H - 0.17], [a - 0.018, H - 0.155], [a - 0.012, H - 0.125], [a - 0.002, H - 0.115], [a, H - 0.08], [a, H - 0.05], [a - 0.004, H - 0.03], [a - 0.014, H - 0.012], [a - 0.032, H], [0, H]],
  step: (a, H) => [[a - 0.032, H - 0.2], [a - 0.022, H - 0.175], [a - 0.006, H - 0.16], [a, H - 0.15], [a, H - 0.115], [a - 0.005, H - 0.105], [a - 0.034, H - 0.09], [a - 0.034, H - 0.012], [a - 0.044, H], [0, H]],
  slope: (a, H) => [[a - 0.012, H - 0.2], [a, H - 0.185], [a, H - 0.07], [a - 0.006, H - 0.058], [a - 0.045, H - 0.004], [a - 0.05, H], [0, H]],
};

/** A bust's pedestal: a granite block or a tall white pillar, then the white waisted socle; returns the top. */
function bustPedestal(g, m, type, i, s = {}) {
  let top;
  if (type === 'pillar' && s.flutes) {
    flutedPillar(g, m, BLOCK.pillar);
    top = BLOCK.pillar;
  } else if (type === 'pillar') {
    g.mat(m.die).flood(0.5);
    const H = BLOCK.pillar, w = 0.5;
    if (g.near) {
      sq(g, [[w / 2 + 0.07, 0], [w / 2 + 0.07, 0.1], [w / 2 + 0.03, 0.16], [w / 2, 0.2], [w / 2, H - 0.18], [w / 2 + 0.04, H - 0.13], [w / 2 + 0.07, H - 0.05], [w / 2 + 0.07, H], [0, H]]);
      // the sunk panel on each face: a raised frame
      for (let f = 0; f < 4; f++) {
        g.push().rotY(f * 90).at(0, 0, w / 2);
        for (const sx of [-1, 1]) g.box({ w: 0.03, h: H - 0.6, d: 0.02, x: sx * (w / 2 - 0.08), y: 0.3 });
        for (const y of [0.3, H - 0.33]) g.box({ w: w - 0.13, h: 0.03, d: 0.02, y });
        g.pop();
      }
    } else {
      g.box({ w: w + 0.14, d: w + 0.14, h: 0.2 });
      g.box({ w, d: w, h: H - 0.4, y: 0.2 });
      g.box({ w: w + 0.14, d: w + 0.14, h: 0.2, y: H - 0.2 });
    }
    top = H;
  } else {
    const H = BLOCK[type];
    g.mat(type === 'granite' ? m.granitePink : i % 3 === 1 ? m.graniteGrey : m.granitePink).flood(0.5);
    // under a measured socle the block goes with its plinth
    const w = type === 'granite' ? 0.58 : 0.52, kind = s.cap || Object.keys(CAPS)[i % 3], a = s.socle ? s.socle.w * (kind === 'slope' ? 0.675 : 0.74) : 0;
    if (a && g.near) {
      const cap = CAPS[kind](a, H), d = cap[0][0];
      sq(g, [[a, 0], [a, 0.09], [a - 0.01, 0.105], [d, 0.125], ...cap]);
    } else if (a) {
      const d = CAPS[kind](a, H)[0][0];
      if (g.mid) g.box({ w: 2 * a, d: 2 * a, h: 0.1 });
      g.box({ w: 2 * d, d: 2 * d, h: H - (g.mid ? 0.25 : 0), y: g.mid ? 0.1 : 0 });
      if (g.mid) g.box({ w: 2 * a, d: 2 * a, h: 0.15, y: H - 0.15 });
    } else if (g.near) sq(g, [[w / 2 + 0.05, 0], [w / 2 + 0.05, 0.08], [w / 2, 0.11], [w / 2, H - 0.08], [w / 2 + 0.04, H - 0.04], [w / 2 + 0.04, H], [0, H]]);
    else g.box({ w: w + 0.06, d: w + 0.06, h: H });
    top = H;
  }
  // the white waisted socle (a copy of the original)
  if (s.socle === false) return top;
  g.mat(m.marble).flood(0.6);
  g.push().at(0, top, 0);
  if (s.socle) {
    socle(g, m, s.socle);
    g.pop();
    return top + socleOf(s);
  }
  if (g.near) sq(g, [[0.2, 0], [0.2, 0.06], [0.185, 0.08], [0.16, 0.1], [0.13, 0.15], [0.125, 0.2], [0.14, 0.23], [0.17, 0.25], [0.17, 0.3], [0, 0.3]]);
  else g.box({ w: 0.36, d: 0.36, h: 0.3 });
  g.pop();
  return top + 0.3;
}

/* ------------------------------------------------------------------------------------------- figures */

function mergedPose(pose) {
  const p = pose || {};
  return { ...POSES.stand, ...(p.base ? POSES[p.base] : null), ...p };
}

/** Options of kit/figure `drawFigure` from a spec. */
function figOpts(s, H, seed) {
  return {
    h: H,
    female: !!s.f,
    robe: s.robe || 'none',
    hem: s.hem,
    mantle: s.mantle,
    cloak: s.cloak,
    hair: s.hair,
    beard: s.beard,
    headdress: s.hd,
    build: s.build,
    holdR: s.holdR,
    holdL: s.holdL,
    support: s.support,
    sandals: s.sandals,
    detail: 'high',
    seed: s.seed || seed,
  };
}

/** One standing (or seated) carved figure from a spec, on the origin. Returns the skeleton, or null at far. */
export function carvedFigure(g, s, H, seed) {
  if (g.far) {
    kitFigure(g, { h: H, female: !!s.f });
    return null;
  }
  const P = mergedPose(s.pose);
  const o = figOpts(s, H, seed);
  const fig = drawFigure(g, o, P);
  const S = fig.S, R = fig.R;
  const F = new Finish(g, H, true);
  const near = g.near;
  if (s.wrap) hipWrap(g, F, S, R, { seed, ...s.wrap, top: s.wrap.top || (S.sitting ? S.hipY / H + 0.02 : undefined) });
  if (s.fall) backFall(g, F, S, R, s.fall.side === 'R' ? -1 : 1, { seed, ...s.fall });
  if (s.leaves) leafSkirt(g, F, S, R, s.leaves);
  if (near) {
    if (s.strap) strap(g, F, S, R, s.strap);
    if (s.belt) belt(g, F, S, R, { ...s.belt, leafy: s.belt.leafy || (s.wrap && s.wrap.leafy) });
    if (s.stole) stole(g, F, S, R);
    if (s.chlamys) cascade(g, F, S, R, outerOf(S), hangAxis(S), { a: 2.35, yTop: 0.8 * H, yEnd: 0.36 * H, seed });
    for (const t of s.head || []) headItem(g, F, S, R, t, { tilt: s.beretTilt });
    for (const t of s.chest || []) chestItem(g, F, S, R, t);
    if (s.snake) snake(g, F, S, R, -0.16 * H, -0.06 * H, 0.36 * H);
  }
  const shapeOf = (side) => {
    const A = side < 0 ? P.armR : P.armL;
    const it = side < 0 ? s.holdR : s.holdL;
    if (A && !Array.isArray(A) && A.hand) return A.hand;
    if (it) return typeof it === 'string' && ['globe', 'owl'].includes(it) ? 'up' : 'hold';
    return 'open';
  };
  for (const [side, item] of [[-1, s.itemR], [1, s.itemL]]) {
    if (!item) continue;
    const [type, opt] = Array.isArray(item) ? item : [item, {}];
    if (!near && !['bow', 'baby', 'drape', 'tambourine', 'sunface'].includes(type)) continue;
    handItem(g, F, S, R, side, shapeOf(side), type === 'flowersUp' ? 'flowersUp' : type, opt || {});
  }
  for (const [type, side, opt] of s.place || []) {
    if (!near && ['flower', 'fruitHeap', 'medusa', 'moneybag', 'dragon', 'crocodile', 'cloud', 'owl'].includes(type)) continue;
    placeItem(g, F, S, R, type, side, opt || {});
  }
  return S;
}

/** The radius of the body at (angle, height) round the hanging axis, for a cascade laid on it. */
function outerOf(S) {
  return (a, y) => {
    const H = S.H;
    const t = (y / H - 0.45) / 0.4;
    return H * (0.07 + 0.03 * Math.max(0, Math.min(1, t)));
  };
}

/** A narrow scarf looped over one forearm and down to the other hand (Beauty). */
function stole(g, F, S, R) {
  const H = S.H;
  const a = S.arms[-1], b = S.arms[1];
  const p0 = a.el, p1 = a.wr;
  const mid = [(p1[0] + b.hand[0]) / 2, Math.min(p1[1], b.hand[1]) - 0.1 * H, 0.08 * H];
  const pts = [p0, p1, mid, b.hand];
  tube(g, F, pts, pts.map((_, i) => [i, 0.018 * H, 0.004 * H, 0, null, { n: 3, a: 0.3, ph: i }]), { seg: 6, ref: [0, 0, 1], startCap: true, endCap: true, capRings: 1, cav: () => 0.3 });
}

/** A statue on its pedestal: the sculpt when it is there (`far`: its far level, in the code), else the kit figure. */
function statue(g, m, s, i, env, far) {
  const [ptype, ph] = s.ped;
  // the sculpts have a narrower slab than the kit figures: the last step of the pedestal goes with what will stand on it
  const sculpted = s.sculpt && (g.far ? far : env && env.sculpt && env.sculpt(s.sculpt));
  const top = pedestal(g, m, ptype, ph, { carve: s.carve, top: sculpted ? 238 : undefined });
  g.mat(m.marble).flood(0.75);
  g.push().at(0, top, 0);
  if (sculpted && drawSculpt(g, env, s.sculpt, { far, height: s.h })) {
    g.pop();
    return;
  }
  const plH = g.far ? 0 : ownPlinth(g, s.pl, Math.min(ptype === 'carved' ? 0.585 : 0.66, s.h * 0.3));
  const H = s.h - 0.11;
  g.push().at(0, plH, 0);
  carvedFigure(g, s, H, i + 1);
  g.pop();
  g.pop();
}

/** A bust on its pedestal: the sculpt when it is there (`far`: its far level, in the code), else the kit's (and two-faced Janus). */
function bustOf(g, m, s, i, env, far) {
  const top = bustPedestal(g, m, s.ped, i, s);
  g.mat(m.marble).flood(0.75);
  const H = s.h / 0.36;
  g.push().at(0, top, 0);
  if (s.sculpt && drawSculpt(g, env, s.sculpt, { far, height: s.h })) {
    g.pop();
    return;
  }
  if (g.far) {
    kitBust(g, { h: s.h, socle: 0 });
    g.pop();
    return;
  }
  if (s.sx && s.sx !== 1) g.scale(s.sx, 1, 1);
  const faces = s.janus ? [0, 180] : [0];
  for (const turn of faces) {
    g.push().rotY(turn);
    const mirror = s.drape === 'R';
    if (mirror) g.mirrorX();
    g.at(0, -0.64 * H, 0);
    const P = { ...POSES.stand, look: (mirror ? -1 : 1) * (s.look || 0), bow: s.bow || 0 };
    const o = { h: H, female: !!s.f, hair: s.hair, beard: turn ? 'long' : s.beard, headdress: s.hd, clothed: s.clothed, detail: 'high', seed: i + 1 };
    const b = drawBust(g, o, P);
    const F = new Finish(g, H, true);
    const R = { r: g.near ? 3 : 1 };
    if (s.drape) bustMantle(g, F, b.S, R, { brooch: !s.f && s.clothed !== 'coat', ease: s.clothed ? 0.008 : 0, wide: s.f ? 0.35 : 0.6, seed: i + 1 });
    if (g.near) {
      for (const t of s.head || []) headItem(g, F, b.S, R, t, { tilt: s.beretTilt });
      for (const t of s.chest || []) chestItem(g, F, b.S, R, t);
    }
    g.pop();
  }
  g.pop();
}

/**
 * A cast-iron vase of Rossi's design, one of the pair at the door of the Coffee House [S: photograph]: on a low broad
 * block of dark granite a stepped foot, three bowed legs and a baluster between them, a wide gadrooned bowl. From May to
 * October it is planted: greenery that hangs over the rim, pink flowers, a dracaena standing up in the middle.
 */
function vaseOf(g, m, s, env) {
  g.mat(m.graniteBrown).flood(0.4);
  g.box({ w: 0.92, d: 0.92, h: VASE_BLOCK });
  g.push().at(0, VASE_BLOCK, 0);
  g.mat(m.iron);
  const planted = !env || !Number.isFinite(env.dayOfYear) || (env.dayOfYear >= PLANTED[0] && env.dayOfYear < PLANTED[1]);
  if (g.far) {
    g.lathe({ profile: [[0.32, 0], [0.12, 0.6], [0.46, 1.4], [0.001, 1.5]], sides: 5 });
    if (planted) g.mat(m.leaf[0]).lathe({ profile: [[0.4, 1.3], [0.55, 1.5], [0.001, 1.9]], sides: 5 });
    g.pop();
    return;
  }
  sq(g, [[0.33, 0], [0.33, 0.07], [0.27, 0.1], [0.235, 0.2], [0.265, 0.24], [0.265, 0.3], [0.21, 0.34], [0, 0.34]]);
  g.lathe({ profile: [[0.1, 0.33], [0.06, 0.4], [0.055, 0.5], [0.1, 0.6], [0.085, 0.72], [0.05, 0.86], [0.075, 0.9], [0.05, 0.95], [0.09, 1.04], [0.16, 1.1]], segments: g.seg(14, 7) });
  g.lathe({ profile: [[0.05, 1.05], [0.2, 1.07], [0.33, 1.15], [0.405, 1.27], [0.415, 1.33]], segments: g.seg(72, 10), ...(g.near ? { lobes: 18, lobeDepth: 0.035 } : {}) });
  g.lathe({ profile: [[0.4, 1.32], [0.425, 1.35], [0.41, 1.38], [0.43, 1.43], [0.475, 1.47], [0.475, 1.51], [0.41, 1.51], [0.4, 1.45], [0.001, 1.45]], segments: g.seg(28, 10), crease: 40 });
  for (let i = 0; i < 3; i++) {
    // a leg: a paw, a shank bowed outwards, a scroll and a mask under the bowl
    g.push().rotY(60 + i * 120);
    g.tube({ path: [[0, 0.36, 0.19], [0, 0.46, 0.17], [0, 0.66, 0.19], [0, 0.88, 0.26], [0, 1.08, 0.33], [0, 1.2, 0.41]], radii: [0.036, 0.034, 0.036, 0.046, 0.052, 0.03], segments: g.seg(8, 4) });
    if (g.near) {
      g.ball({ y: 0.37, z: 0.215, rx: 0.05, ry: 0.038, rz: 0.066, segments: 10, rings: 6 });
      for (const x of [-0.028, 0, 0.028]) g.ball({ x, y: 0.36, z: 0.27, r: 0.02, segments: 6, rings: 4 });
      g.ball({ y: 1.05, z: 0.36, rx: 0.055, ry: 0.07, rz: 0.05, segments: 12, rings: 8 });
      g.ball({ y: 1.045, z: 0.41, rx: 0.014, ry: 0.024, rz: 0.018, segments: 6, rings: 4 });
      for (const x of [-1, 1]) g.tube({ path: [[x * 0.05, 1.08, 0.34], [x * 0.085, 1.05, 0.33], [x * 0.09, 0.99, 0.32], [x * 0.06, 0.96, 0.31]], r: 0.016, segments: 5 });
    }
    g.pop();
  }
  if (planted) plants(g, m, s);
  g.pop();
}
const VASE_BLOCK = 0.42;
/** The days on which the vases are planted and emptied [E]. */
const PLANTED = [135, 288];

/** What grows in a vase at the door of the Coffee House; the rim of the bowl is at y = 1.5, 0.45 m from the axis. */
function plants(g, m) {
  let h = 90713;
  const rnd = () => {
    h = (Math.imul(h, 1103515245) + 12345) & 0x7fffffff;
    return h / 0x7fffffff;
  };
  g.mat(m.leaf[2]);
  g.lathe({ profile: [[0.43, 1.46], [0.45, 1.54], [0.3, 1.64], [0.001, 1.68]], segments: g.seg(12, 7) });
  const leaf = (x, y, z, a, tip, l, w) => {
    // a pointed oval folded along its rib, its tip `tip` below or above the stalk
    const dx = Math.sin(a), dz = Math.cos(a), A = [x, y, z], B = [x + dx * l, y + tip, z + dz * l];
    const L = [x + dx * l * 0.42 + dz * w, y + tip * 0.3 + 0.014, z + dz * l * 0.42 - dx * w], R = [x + dx * l * 0.42 - dz * w, y + tip * 0.3 + 0.014, z + dz * l * 0.42 + dx * w];
    g.face([A, B, L]).face([A, L, B]).face([A, R, B]).face([A, B, R]);
  };
  const n = g.near ? 460 : 40, big = g.near ? 1 : 2.4;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, a = i * 2.39996 + rnd() * 0.4, r = 0.08 + 0.44 * Math.sqrt(t) + 0.05 * rnd(), y = 1.74 - 0.9 * Math.max(0, r - 0.2) ** 2 - 0.13 * t + 0.09 * (rnd() - 0.4);
    g.mat(m.leaf[i % 3]);
    leaf(Math.sin(a) * r, y, Math.cos(a) * r, a + (rnd() - 0.5) * 1.6, -0.06 + 0.07 * rnd(), (0.095 + 0.04 * rnd()) * big, (0.036 + 0.014 * rnd()) * big);
  }
  // shoots hanging over the rim, longest at one side
  const shoots = g.near ? 26 : 8;
  for (let i = 0; i < shoots; i++) {
    const a = (i / shoots) * 2 * Math.PI + rnd() * 0.2, len = 0.16 + 0.42 * Math.max(0, Math.cos(a - 1.1)) ** 1.5 + 0.16 * rnd(), k = g.near ? Math.ceil(len / 0.035) : 2;
    for (let j = 0; j < k; j++) {
      const t = (j + 1) / k, r = 0.53 + 0.06 * Math.sin(t * 2.4) + 0.02 * rnd(), y = 1.6 - len * t - 0.02 * rnd();
      g.mat(m.leaf[(i + j) % 3]);
      leaf(Math.sin(a) * r, y, Math.cos(a) * r, a + (j % 2 ? 1 : -1) * (0.7 + 0.5 * rnd()), -0.06, (0.075 + 0.025 * rnd()) * big, (0.028 + 0.01 * rnd()) * big);
    }
  }
  if (g.near) {
    g.mat(m.petal);
    for (let i = 0; i < 17; i++) {
      const a = i * 2.39996 + 0.5, r = 0.3 + 0.3 * rnd(), y = 1.79 - 1.5 * Math.max(0, r - 0.2) ** 2 + 0.03 * rnd();
      g.push().at(Math.sin(a) * r, y, Math.cos(a) * r).rotY((a * 180) / Math.PI).rotX(35 + 50 * rnd());
      g.lathe({ profile: [[0.044, 0.008], [0.03, 0.02], [0.001, 0.004]], segments: 15, lobes: 5, lobeDepth: 0.22 });
      g.pop();
    }
  }
  // the dracaena: long narrow blades, the inner ones upright
  const blades = g.near ? 34 : 9;
  for (let i = 0; i < blades; i++) {
    const t = i / blades, a = i * 2.39996, lean = 0.05 + 0.95 * t ** 1.2, L = 0.72 - 0.14 * t + 0.1 * rnd(), w = g.near ? 0.013 : 0.026, k = g.near ? 4 : 2, dx = Math.sin(a), dz = Math.cos(a);
    g.mat(m.blade[i % 2]);
    let x = 0.02, y = 1.68, q = [[dz * w * 0.6 + dx * x, y, -dx * w * 0.6 + dz * x], [-dz * w * 0.6 + dx * x, y, dx * w * 0.6 + dz * x]];
    for (let j = 1; j <= k; j++) {
      const b = lean * (0.55 + 0.75 * (j / k)), v = j === k ? 0.001 : w * (1 - 0.5 * (j / k));
      x += (Math.sin(b) * L) / k;
      y += (Math.cos(b) * L) / k;
      const p = [[dz * v + dx * x, y, -dx * v + dz * x], [-dz * v + dx * x, y, dx * v + dz * x]];
      g.quad(q[0], q[1], p[1], p[0]);
      g.quad(q[1], q[0], p[0], p[1]);
      q = p;
    }
  }
}

/* -------------------------------------------------------------------------------------------- groups */

/** A rocky oval base for a group. */
function groupBase(g, w, d, h) {
  g.push().scale(1, 1, d / w);
  g.lathe({ profile: [[w / 2, 0], [w / 2, h * 0.7], [w / 2 - 0.03, h], [0, h]], segments: g.seg(20, 10, 6), crease: 40 });
  g.pop();
}

function group(g, m, s, i) {
  const top = pedestal(g, m, s.ped[0], s.ped[1], s.ped[0] === 'low' ? { w: 1.15, d: 0.75 } : {});
  g.mat(m.marble).flood(0.75);
  g.push().at(0, top, 0);
  if (i === 30) satyrGroup(g, m);
  else if (i === 39) sabineA(g, m);
  else if (i === 60) sabineB(g, m);
  else if (i === 90) peaceVictory(g, m);
  g.pop();
}

/** Satyr and bacchante (Triscorni after the Vatican group): both seated, he reaches round her shoulders. */
function satyrGroup(g, m) {
  if (!g.far) groupBase(g, 0.95, 0.55, 0.08);
  g.push().at(-0.25, 0.08, 0).rotY(22);
  carvedFigure(g, { robe: 'none', hair: 'curls', beard: 'short', build: 'heroic', pose: { base: 'seated', armL: [82, 75, 25], armR: [35, 15, 55], look: 25, bow: -4 }, place: [['rock', -1, { h: 0.0001 }]] }, 1.5, 31);
  g.pop();
  g.push().at(0.22, 0.08, 0.02).rotY(-12);
  carvedFigure(g, { f: 1, robe: 'none', hair: 'bun', wrap: { knot: 'R', long: 'L', lo: 0.06, hi: 0.14, slant: 0.02 },
    pose: { base: 'seated', legR: [80, 70, -18], legL: [72, 90, 8], armR: [30, 70, 40], armL: [20, 40, 60], hips: 5, look: -35, lean: -4 } }, 1.45, 32);
  g.pop();
  // their seats: a stump under him, a rock under her
  if (!g.far) {
    g.ball({ rx: 0.2, ry: 0.22, rz: 0.18, x: -0.3, y: 0.26, z: -0.06, segments: g.seg(10, 6), rings: g.seg(6, 4) });
    g.ball({ rx: 0.22, ry: 0.22, rz: 0.2, x: 0.25, y: 0.26, z: -0.08, segments: g.seg(10, 6), rings: g.seg(6, 4) });
  }
}

/** Rape of a Sabine (Bacchus and Ariadne): he stands, carrying her high on his left shoulder. */
function sabineA(g, m) {
  if (!g.far) groupBase(g, 0.9, 0.75, 0.12);
  const Hm = 1.85;
  g.push().at(0, 0.12, 0);
  carvedFigure(g, { robe: 'none', wrap: { knot: 'R', long: 'L', lo: 0.4, hi: 0.45, slant: 0.01 }, hair: 'curls', build: 'heroic',
    pose: { legR: [0, 0, 4], legL: [12, 22, 6], weight: 'R', armL: [150, 60, 70], armR: [60, 30, 85], look: -30, bow: -5 },
    support: { type: 'stump', at: [-0.13, -0.1], h: 0.32 } }, Hm, 41);
  // she lies over his left shoulder, twisting back: hips at the shoulder, head up and out
  g.push().at(0.22, Hm * 0.8, 0.02).rotY(10).rotZ(-34).rotX(-10);
  g.at(0, -0.5 * 1.6, 0);
  carvedFigure(g, { f: 1, robe: 'none', hair: 'bun', pose: { legR: [25, 40, 6], legL: [5, 15, 4], armR: [60, 80, 20], armL: [170, 30, 20], look: -40, bow: -15, twist: 15 } }, 1.6, 42);
  g.pop();
  g.pop();
}

/** The second Sabine group: he strides, clasping her against his chest; she twists up and back. */
function sabineB(g, m) {
  if (!g.far) groupBase(g, 0.9, 0.75, 0.12);
  const Hm = 1.75;
  g.push().at(0, 0.12, -0.05);
  carvedFigure(g, { robe: 'none', hair: 'curls', build: 'heroic', pose: { legL: [22, 32, 4], legR: [-18, 10, 4], armR: [75, 25, 75], armL: [70, 15, 95], lean: 8, look: 15, bow: -10 },
    support: { type: 'stump', at: [0.05, -0.16], h: 0.42 } }, Hm, 43);
  g.push().at(-0.04, Hm * 0.5, 0.2).rotY(-20).rotZ(28).rotX(-12);
  carvedFigure(g, { f: 1, robe: 'none', hair: 'bun', pose: { legR: [20, 35, 5], legL: [-10, 25, 5], armR: [175, 25, 10], armL: [95, 85, 15], look: 40, bow: -25, twist: -15 } }, 1.6, 44);
  g.pop();
  g.pop();
  if (g.near) {
    // a helmet and an overturned jar on the rocks
    g.ball({ rx: 0.12, ry: 0.09, rz: 0.13, x: -0.28, y: 0.18, z: 0.18, segments: 10, rings: 5 });
    g.push().at(0.3, 0.2, 0.15).rotZ(80);
    g.vase({ h: 0.3, type: 'amphora' });
    g.pop();
  }
}

/** Peace and Victory, the allegory of the Peace of Nystad: Russia seated, Victory behind crowning her. */
function peaceVictory(g, m) {
  if (!g.far) {
    groupBase(g, 1.2, 0.7, 0.14);
    // the rock under them
    g.ball({ rx: 0.5, ry: 0.28, rz: 0.3, x: 0.05, y: 0.18, z: -0.08, segments: g.seg(12, 6), rings: g.seg(6, 4) });
  }
  // Russia: seated on the rock at the front left, the torch reversed in her right hand, the horn of plenty in her left
  g.push().at(-0.22, 0.14, 0.12).rotY(15);
  carvedFigure(g, { f: 1, robe: 'none', hair: 'bun', hd: 'wreath', wrap: { knot: 'L', long: 'R', lo: 0.05, hi: 0.14, slant: 0.02 },
    pose: { base: 'seated', armR: [30, 40, 30], armL: [30, 30, 110], look: 25, bow: -20 }, holdR: { type: 'torch', down: true, h: 0.32 }, holdL: 'cornucopia' }, 1.5, 51);
  g.pop();
  // Victory behind and higher, wings spread, the wreath over Russia's head, a palm in her left hand
  g.push().at(0.2, 0.32, -0.16).rotY(-15);
  const S = carvedFigure(g, { f: 1, robe: 'long', hair: 'bun', pose: { legR: [0, 0, 3], legL: [14, 24, 6], weight: 'R', armR: [140, 35, 35], armL: [20, 50, 40], look: 25, bow: 10 },
    holdR: { type: 'wreath', r: 0.05 }, holdL: 'palm' }, 1.45, 52);
  if (S) {
    const w = 0.957;
    g.push().at(S.pivot[0], S.pivot[1], S.pivot[2]).rotX(S.lean * w).rotY(S.twist * w).rotZ(S.hipRoll + (S.shRoll - S.hipRoll) * w);
    g.at(-S.pivot[0], -S.pivot[1], -S.pivot[2]);
    wings(g, { h: 1.45, span: 0.5, raise: 35, sweep: 30 });
    g.pop();
  } else wings(g, { h: 1.45, span: 0.5, raise: 35, sweep: 30 });
  g.pop();
  if (g.far) return;
  // the lion of Sweden lying at the front right, the eagle at the right, trophies at the front left
  g.push().at(0.32, 0.14, 0.18).rotY(-70);
  g.lion({ h: 0.32, pose: 'lie' });
  g.pop();
  g.push().at(0.5, 0.3, -0.05).rotY(-60);
  g.eagle({ h: 0.38, heads: 1, spread: 0.5 });
  g.pop();
  if (g.near) {
    g.push().at(-0.48, 0.2, 0.22).rotY(70).rotX(-80);
    g.cyl({ r: 0.07, r2: 0.055, h: 0.4, segments: 10 });
    g.pop();
    g.push().at(-0.35, 0.24, 0.3).rotX(-70);
    g.lathe({ profile: [[0.001, 0], [0.16, 0.01], [0.15, 0.03], [0.05, 0.05], [0.001, 0.06]], segments: 16 });
    g.pop();
  }
}

/* ---------------------------------------------------------------------------------------- winter cases */

/**
 * A winter case as the garden puts them up (Commons photograph of the Crown fountain in late autumn: five of them in
 * view): a tall plain cabinet of upright boards, pale grey, with a door on strap hinges, under a thin dark sheet
 * that hangs over all round and falls to one side. `top` the height it starts at.
 */
export function plankCase(g, m, { w, d, h, top }) {
  g.mat(m.case).flood(0.4);
  g.box({ w, d, h, y: top });
  if (g.near) {
    // battens over the corners, the door in the front between two of them, its hinges and hasp
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box({ w: 0.06, d: 0.06, h: h - 0.01, x: sx * (w / 2 - 0.018), z: sz * (d / 2 - 0.018), y: top });
    g.mat(m.iron);
    for (const t of [0.12, 0.5, 0.86]) g.box({ w: 0.2, h: 0.045, d: 0.012, x: w / 2 - 0.12, y: top + h * t, z: d / 2 + 0.018 });
    g.box({ w: 0.12, h: 0.05, d: 0.014, x: -w / 2 + 0.09, y: top + h * 0.5, z: d / 2 + 0.018 });
  }
  g.mat(m.caseLid);
  g.push().at(0, top + h + 0.005, 0).rotX(-3.5);
  g.box({ w: w + 0.16, d: d + 0.18, h: 0.035 });
  g.pop();
}

/** The plank case over a statue or a bust in winter: it stands on the ground and takes in the pedestal [S: photo]. */
function winterCase(g, m, s, i) {
  const [fw, fd] = caseOf(s, i);
  plankCase(g, m, { w: fw, d: fd, h: caseHeight(s), top: 0 });
}

/** Width of the case over a statue on a carved pedestal (0.64 m at the base): it goes round the arms, not the die [E]. */
const CARVED_CASE = 0.95;

/** Plan of the case of a position: round the foot of its pedestal and the arms of the figure [E]. */
function caseOf(s, i) {
  if (s.k === 'b') return [0.86, 0.86];
  if (s.k === 'v') return [1.06, 1.06];
  if (s.k === 'g') return s.ped && s.ped[0] === 'drum' ? [1.42, 1.42] : [1.6, 1.2];
  const [w, d] = footprintOf(i);
  return s.ped[0] === 'carved' ? [CARVED_CASE, CARVED_CASE] : [Math.max(1.0, Math.min(1.42, w)) + 0.12, Math.max(1.0, Math.min(1.42, d)) + 0.12];
}

/** Height of the case of a position. */
function caseHeight(s) {
  if (s.k === 'b') return topOf(s) + s.h + 0.1;
  if (s.k === 'v') return VASE_BLOCK + 1.7;
  return s.ped[1] + (s.k === 'g' ? 2.1 : s.h) + 0.14;
}

/* --------------------------------------------------------------------------------------------- model */

/**
 * The floodlights stand round each statue, not round the middle of its group (`meta.flood.axes`): the plain marble
 * drawn since vertex `from` gets its offset from the axis `x, z` as uv (a pattern is what needs uv, it has none).
 */
function ownLight(g, from, x, z) {
  for (let i = from; i < g.nv; i++) {
    if (g.mt[i * 4 + 1]) continue;
    g.uvs[i * 2] = g.pos[i * 3] - x;
    g.uvs[i * 2 + 1] = g.pos[i * 3 + 2] - z;
  }
}

/**
 * The lamps lie in the grass and look up: the last step of a pedestal and the foot of a case get the least of them, and
 * the light grows to full over `FOOT` metres. Without it the block at the grass is as bright as the marble and the whole
 * thing seems to glow by itself. The vertices drawn since `from` (pedestals stand on y = 0 of the model).
 */
const FOOT = 0.42;
function footLight(g, from) {
  for (let i = from; i < g.nv; i++) {
    const y = g.pos[i * 3 + 1];
    if (y >= FOOT) continue;
    const a = i * 4 + 3;
    g.mt[a] = Math.round(g.mt[a] * (0.3 + 0.7 * Math.max(0, y) / FOOT));
  }
}

/** One position: statue, bust, group or vase (or its winter case), in the frame turned to the alley. */
function position(g, m, i, winter, env, far) {
  const s = SPECS[i];
  if (!s) return;
  if (winter) return winterCase(g, m, s, i);
  if (s.k === 'b') bustOf(g, m, s, i, env, s.sculpt && far ? far[s.sculpt] : undefined);
  else if (s.k === 'v') vaseOf(g, m, s, env);
  else if (s.k === 'g') group(g, m, s, i);
  else statue(g, m, s, i, env, s.sculpt && far ? far[s.sculpt] : undefined);
}

/**
 * Where the levels of a sculpted statue end (`meta.nearTo`, `meta.midTo`): beyond 11 m the dense mesh has several
 * triangles to a pixel and the marble sparkles; at 45 m the figure is 30 pixels tall.
 */
const SCULPT_RANGE = { nearTo: 11, midTo: 45 };
/** The same for a bust: its 32 000 triangles lie on a third of the surface of a statue, and three quarters of a metre are 30 pixels at 20 m. */
const BUST_RANGE = { nearTo: 8, midTo: 20 };

/** Width and depth (m) of what stands on the ground at a position: the pedestal, or the winter case if wider. */
function footprintOf(i) {
  const s = SPECS[i] || {};
  if (s.k === 'b') return [0.66, 0.66];
  if (s.k === 'v') return [0.92, 0.92];
  if (s.k === 'g') return [1.5, 1.1];
  if (s.ped && s.ped[0] === 'carved') return [CARVED_CASE, CARVED_CASE];
  return s.ped && s.ped[0] === 'drum' ? [1.3, 1.3] : [1.1, 1.1];
}

/**
 * The landmark model of one group of statues: `{ meta, build, collision, sculpts }`.
 * @param {string} key one of GROUPS
 * @param {Object<string, string>} [far] the far level of each sculpted statue of the group: name -> the default export
 *   of `sculpts/<name>.far.js` (without it the kit's silhouette stands in the distance)
 */
export function statueModel(key, far) {
  const grp = GROUPS.find((q) => q.key === key);
  if (!grp) throw new Error(`no statues in the group "${key}": sculpt: '${key}' is missing in specs.js, or all busts of this alley have models of their own and summer-garden-statues-${key}.js must go`);
  const sculpted = grp.ids.map((i) => SPECS[i].sculpt).filter(Boolean);
  const recs = grp.ids.map((i) => STATUE_INFO[i]);
  let cx = 0, cz = 0;
  for (const r of recs) {
    cx += r.x / recs.length;
    cz += r.z / recs.length;
  }
  cx = Math.round(cx * 10) / 10;
  cz = Math.round(cz * 10) / 10;
  let radius = 0;
  for (const r of recs) radius = Math.max(radius, Math.hypot(r.x - cx, r.z - cz));
  const f = frameOf(SG, {});
  const [X, Z] = toWorld(f, cx, cz);
  const meta = {
    id: `summer-garden-statues-${key}`,
    name: `Летний сад: скульптура (${grp.name})`,
    replaces: [],
    at: { e: Math.round(X * 100) / 100, n: Math.round(-Z * 100) / 100 },
    facing: SG.facing,
    ground: 'curb',
    radius: Math.ceil(radius + 2),
    // with the winter case over it; the other groups hold some high ones
    height: sculpted.length ? Math.max(...grp.ids.map((i) => topOf(SPECS[i]) + SPECS[i].h)) + 0.2 : 4.2,
    // where a single marble needs its dense level and where it is a silhouette (src/world/landmarks.js, rule 4)
    ...(sculpted.length ? (grp.ids.every((i) => SPECS[i].k === 'b') ? BUST_RANGE : SCULPT_RANGE) : null),
    clear: recs.map((r) => ({ x: r.x - cx, z: r.z - cz, r: 1.2, props: true, barriers: false })),
    // where each statue stands and which way it looks: the trellis walls of the garden make a niche round its
    // pedestal (or its winter case), open to the alley (ctx.world.landmarks.anchors('statue'), vegetation)
    anchors: grp.ids.map((i) => {
      const r = STATUE_INFO[i];
      const [w, d] = footprintOf(i);
      return { kind: 'statue', x: r.x - cx, z: r.z - cz, yaw: YAW[i], w, d };
    }),
    // the plank cases go on and come off on these days, the vases are planted and emptied on theirs (rebuilt by the
    // landmark system when the day crosses one)
    seasons: [WINTER.uncoverTo + 1, ...(grp.ids.some((i) => SPECS[i].k === 'v') ? PLANTED : []), WINTER.coverFrom],
    // `pool`: what the same lamps leave on the grass and the hedge round each pedestal (landmark/pools.js)
    flood: { color: '#FFE6C4', strength: 0.9, axes: true, pool: { radius: 3, intensity: 5 } },
    studio: { detail: sculpted.length ? [0, 2.35, 0, 1.32, YAW[grp.ids[0]], 0] : [recs[0].x - cx, 2.2, recs[0].z - cz, 5, 30, 8] },
  };
  return {
    meta,
    /** The baked files a level needs (landmark/sculpt.js): none in winter, under the cases. */
    sculpts: (q) => (!sculpted.length || winterOf(q) ? [] : sculptFiles(sculpted, q, (name) => new URL(`./sculpts/${name}.vws`, import.meta.url))),
    build(k, env) {
      const g = k.geo(env);
      const m = mats(k);
      const winter = winterOf(env);
      for (const i of grp.ids) {
        const r = STATUE_INFO[i];
        g.push().at(r.x - cx, 0, r.z - cz).rotY(YAW[i]);
        const from = g.nv;
        position(g, m, i, winter, env, far);
        ownLight(g, from, r.x - cx, r.z - cz);
        footLight(g, from);
        g.pop();
      }
      return g;
    },
    collision(c) {
      for (const i of grp.ids) {
        const r = STATUE_INFO[i];
        const s = SPECS[i] || {};
        const x = r.x - cx, z = r.z - cz;
        if (s.k === 'b') c.box({ x, z, w: 0.66, d: 0.66, y0: 0, y1: topOf(s) + (s.h || 0.7) });
        else if (s.k === 'v') c.box({ x, z, w: 0.92, d: 0.92, y0: 0, y1: 2 });
        else if (s.k === 'g') c.box({ x, z, w: 1.5, d: 1.1, deg: YAW[i], y0: 0, y1: (s.ped ? s.ped[1] : 0.6) + 2.0 });
        else {
          const carved = s.ped && s.ped[0] === 'carved', w = carved ? 0.7 : 1;
          c.box({ x, z, w, d: w, deg: carved ? YAW[i] : 0, y0: 0, y1: (s.ped ? s.ped[1] : 1.2) + (s.h || 2) });
        }
      }
    },
  };
}
