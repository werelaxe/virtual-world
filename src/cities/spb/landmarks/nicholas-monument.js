/**
 * Памятник Николаю I (1856–1859; A. Montferrand, statue by P. Klodt, pedestal figures by R. Zaleman, reliefs by
 * N. Ramazanov [S:W]). Dossier: docs/style/landmarks.md §4.4.
 *
 * Local frame: origin = the mapped point of the monument on the square, +z = where the horse looks: the
 * cathedral (≈ 324°) [K]; +x = 54°.
 *
 * The horse stands on its two hind legs only, with no third support [S:W]. The rider and the four women are modelled in clay by
 * scripts/equestrian/ (groups/klodt-nicholas.js, groups/virtues.js) and baked into nicholas-monument/sculpts/; until a file has
 * arrived figures of the kit stand in. The ornament that almost hides the drum (a heap of arms and banners between bundled fasces
 * on each side, the swag of oak and laurel round its foot) and the crowned cartouches of the piers are cast the same way from
 * groups/nicholas-ornament.js and bent round the walls here (`bendOn`).
 * 16.3 m in all [K] above three steps of red granite, the statue 6 m [S:W]. The pedestal follows the photographs and
 * the prints of 1859 [K]: a plain step and a socle of raised panels, of dark grey Serdobol granite; a tier of crimson Shoksha quartzite, a curved wall between
 * four projecting piers, with a fluted foot, a dentil cornice, a dated bronze relief on every side and a crowned shield on
 * every pier; on the piers four seated bronze women before great scrolls that run up to the cornice: Strength with a
 * spear, the lion lying round her seat, and Justice with a sword and a pair of scales in front, Faith under a veil with a book and a cross and Wisdom
 * with a mirror behind; between them an oval drum of white marble with festoons at its foot, trophies of arms on three
 * sides and in front the imperial eagle over the words «НИКОЛАЮ I ИМПЕРАТОРУ ВСЕРОССІЙСКОМУ. 1859.». Heights of the tiers are
 * measured on the photographs against the 16.3 m. The reliefs: the square in December 1825, the cholera riot of 1831,
 * the reward of Speransky for the code of laws of 1832, the railway bridge of 1851 [S:W]; which side carries which is
 * not known for sure, and their crowds are free compositions on those themes.
 */
import { drawSculpt, sculptFiles } from '../../../world/landmark/sculpt.js';
import { ovalPlan, boxPlan, tier, along, alongFaces, ribbon, acanthus, festoon, armsTrophy, crownedShield, reliefOn, finishOf } from '../../../world/landmark/ext/equestrian/ornament.js';
import { chainAt, grid, add, mul, norm, smooth } from '../../../world/landmark/kit/figure/mesh.js';
import { strap } from '../../../world/landmark/ext/equestrian/trimmings.js';
import { verdigris, stained } from '../../../world/landmark/ext/equestrian/verdigris.js';
import { bendOn } from '../../../world/landmark/ext/equestrian/onwall.js';
import groupFar from './nicholas-monument/sculpts/klodt-nicholas.far.js';
import strengthFar from './nicholas-monument/sculpts/strength.far.js';
import faithFar from './nicholas-monument/sculpts/faith.far.js';
import wisdomFar from './nicholas-monument/sculpts/wisdom.far.js';
import justiceFar from './nicholas-monument/sculpts/justice.far.js';

export const meta = {
  id: 'nicholas-monument',
  name: 'Памятник Николаю I',
  replaces: [],
  at: { e: -409.03, n: -770.96 },
  facing: 324,
  ground: 'curb',
  radius: 12,
  height: 17.3,
  nearTo: 90, // carved finer than a pixel further out (landmark/README.md §11)
  midTo: 240,
  clear: [{ x: 0.25, z: 0.55, r: 11.4, props: true, barriers: true }],
  flood: { color: '#FFE6C4', strength: 1.1 },
  studio: { detail: [0, 9, 3, 14, 30, 10] },
};

const RAIL = { x: 0.25, z: 0.55, r: 10.7, n: 22 }; // the railing (OSM fence) round the monument
const TOP = 10.3; // the top of the pedestal, under the bronze plate
const T1 = 1.75, T2 = 5.2; // grey granite up to T1, crimson quartzite up to T2, white marble up to TOP
const BODY = [3.35, 4.35]; // half axes (x, z) of the crimson wall
const DRUM = [1.62, 2.78], DRUM_E = 2.6; // of the marble drum, squarer than an ellipse
const PIER = { w: 1.95, d: 4.5, deg: 42 }; // the piers under the virtues
const LAMP = { x: 5.35, z: 6.65, h: 6.5 }; // the four iron lamps stand on the corners of the top step
const STEP = { n: 3, h: 0.3, tread: 0.37, x: 6.05, z: 7.35, cut: 0.85 }; // the red granite steps [E: photographs]
// the light of the four standards, five lanterns each (landmark/pools.js)
meta.lamps = [1, -1].flatMap((sx) => [1, -1].map((sz) => ({ x: sx * LAMP.x + RAIL.x * 0.5, y: STEP.n * STEP.h + LAMP.h - 1.1, z: sz * LAMP.z + RAIL.z * 0.5, I: 170, R: 28 })));
const RISE = STEP.n * STEP.h + 0.1; // how high the numbers of the pedestal stand above the square

/**
 * Four seated bronze women (Zaleman; said to carry the likenesses of the empress and the daughters), round from +z to +x, after
 * the prints of 1859: each sits before her scroll, the toes over the edge of the pier.
 */
const VIRTUE_H = 4.2; // the height each would have standing
const VIRTUES = [
  { name: 'strength', sx: 1, sz: 1, far: strengthFar, kit: { headdress: 'wreath', holdR: { type: 'spear', h: 1.2 }, holdL: 'shield' } },
  { name: 'faith', sx: 1, sz: -1, far: faithFar, kit: { headdress: 'veil', holdR: 'cross', holdL: 'book' } },
  { name: 'wisdom', sx: -1, sz: -1, far: wisdomFar, kit: { headdress: 'diadem', holdL: 'mirror' } },
  { name: 'justice', sx: -1, sz: 1, far: justiceFar, kit: { headdress: 'diadem', holdR: 'sword', holdL: 'scales' } },
];

/** The bronze ornament of the pedestal: the arms on the drum, the swag at its foot, the crowned cartouche of the piers. */
const ORNAMENT = ['trophy', 'garland', 'cartouche'];

/** The baked sculpture a level needs (src/world/landmark/sculpt.js). */
export const sculpts = (q) => sculptFiles(['klodt-nicholas', ...VIRTUES.map((v) => v.name), ...ORNAMENT], q, (name) => new URL(`./nicholas-monument/sculpts/${name}.vws`, import.meta.url));

/* ---- the four reliefs of Ramazanov: `man(u, y, depth, deg, scale, pose, options)`, u and y in shares of the panel ---- */
const KNEEL = { armR: [70, 20, 60], armL: [60, 20, 70], legR: [20, 105, 4], legL: [75, 90, 6], lean: 24, bow: 14 };
const CHEER = { base: 'stand', armR: [150, 20, 15], armL: [40, 30, 60] };
const LISTEN = { base: 'stand', armR: [40, 10, 80], armL: [12, 30, 20], bow: 12 };
const SCENES = [
  {
    // the Winter Palace, 14 December 1825: Nicholas on the steps hands his son to the sappers
    date: '1825',
    draw(q) {
      q.steps(3);
      q.arcade(5);
      for (const u of [-0.92, -0.8, -0.7]) q.man(u, 0.16, 0.2, 40, 0.86, 'stand', { headdress: 'helmet' });
      q.man(-0.86, 0.02, 0.5, 60, 0.92, LISTEN);
      q.man(-0.36, 0.13, 0.6, 30, 1.12, { base: 'stand', armR: [20, 40, 40], armL: [70, 30, 20], look: 12 }, { hero: true });
      q.man(-0.12, 0.13, 0.5, 20, 0.62, 'stand');
      q.man(0.1, 0.04, 0.55, -120, 0.95, KNEEL);
      q.man(0.22, 0.1, 0.3, -70, 0.95, CHEER);
      q.man(0.4, 0.02, 0.6, -40, 1.0, { ...CHEER, legL: [30, 20, 10], legR: [-14, 6, 10] });
      q.man(0.52, 0.12, 0.25, -60, 0.95, CHEER, { holdR: { type: 'banner', h: 1.1 } });
      q.man(0.68, 0.02, 0.45, -20, 0.95, 'stand', { headdress: 'helmet' });
      q.man(0.86, 0.02, 0.5, -30, 0.92, LISTEN);
      q.man(0.94, 0.15, 0.2, -40, 0.86, 'stand', { headdress: 'helmet' });
    },
  },
  {
    // the opening of the railway to Moscow, 1851: the emperor at the Verebye bridge
    date: '1851',
    draw(q) {
      q.bridge();
      q.man(-0.1, 0.03, 0.6, 40, 1.1, { base: 'stand', armR: [84, 30, 10], armL: [20, 30, 60] }, { hero: true });
      for (const [u, y, d, a] of [[-0.9, 0.02, 0.5, 60], [-0.76, 0.06, 0.3, 50], [-0.62, 0.02, 0.5, 70], [-0.45, 0.05, 0.3, 40], [0.12, 0.04, 0.35, -30], [0.27, 0.02, 0.5, -60]]) q.man(u, y, d, a, 0.94, u < -0.7 ? CHEER : LISTEN);
      q.horse(0.62, 0.02, 0.5, 90, 'stand', true);
      q.man(0.92, 0.02, 0.5, -60, 0.94, 'stand');
    },
  },
  {
    // the code of laws, 1832: the emperor takes the star from his own coat for Speransky before the council
    date: '1832',
    draw(q) {
      q.arcade(4);
      q.steps(1);
      q.man(-0.08, 0.05, 0.6, 50, 1.12, { base: 'stand', armR: [70, 10, 40], armL: [60, 30, 30] }, { hero: true });
      q.man(0.16, 0.05, 0.55, -70, 1.0, { ...LISTEN, bow: 22, lean: 8 });
      for (const [i, u] of [-0.92, -0.78, -0.64, -0.5, -0.34, 0.36, 0.5, 0.64, 0.78, 0.92].entries()) q.man(u, 0.05 + (i % 2) * 0.05, i % 2 ? 0.25 : 0.5, u < 0 ? 50 : -50, i % 2 ? 0.9 : 0.96, i % 3 ? LISTEN : 'stand');
    },
  },
  {
    // the Haymarket, 22 June 1831: standing in his carriage the emperor stops the crowd of the cholera riot
    date: '1831',
    draw(q) {
      q.church(0.36);
      q.house(-0.86);
      q.carriage(0.12);
      q.man(-0.08, 0.36, 0.45, 80, 0.62, { base: 'sit', armR: [60, 10, 20], armL: [60, 10, 20] }, { raise: true });
      q.man(0.13, 0.3, 0.6, 20, 0.92, { base: 'stand', armR: [165, 30, 10], armL: [30, 30, 80] }, { hero: true });
      q.man(0.32, 0.34, 0.3, 30, 0.72, 'stand', { hero: true });
      q.horse(-0.46, 0.05, 0.55, -90, 'walk');
      q.horse(-0.52, 0.1, 0.25, -90, 'walk');
      q.horse(0.74, 0.14, 0.35, -90, 'stand', true);
      for (const [u, a, k] of [[-0.93, 70, 0.7], [-0.84, 80, 0.66], [0.06, -60, 0.6], [0.2, -110, 0.62], [0.55, -90, 0.68], [0.68, -70, 0.7], [0.82, -100, 0.66]]) q.man(u, 0.0, 0.6, a, k * 1.2, KNEEL, { beard: 'full' });
      q.man(0.94, 0.0, 0.55, -60, 0.8, LISTEN, { beard: 'full' });
    },
  },
];
function crowd(g, F, sc, w, h) {
  return (place) => {
    if (!g.near) return;
    const U = (u) => u * (w / 2 - 0.27), lo = 0.13, ih = h - 0.28, Y = (y) => lo + y * ih;
    let n = 0;
    const line = (p, ww, th) => strap(g, F, p, ww, th, { up: [0, 0, 1], n: p.length - 1 });
    const q = {
      man(u, y, depth, deg, scale, pose, o = {}) {
        const { hero, raise, ...rest } = o, H = ih * 0.68 * scale;
        place(U(u), Y(y) - (raise ? H * 0.32 : 0), depth, () => {
          g.push().rotY(deg);
          const opt = { h: H, pose, detail: 'low', seed: 7 + n++, dress: 'frock', hair: 'short', ...rest };
          if (hero) g.figure({ ...opt, dress: 'uniform', headdress: 'helmet', epaulettes: true });
          else g.withLod('mid', () => g.figure(opt));
          g.pop();
        });
      },
      horse(u, y, depth, deg, pose, ridden) {
        const H = ih * 0.4;
        place(U(u), Y(y), depth, () => {
          g.push().rotY(deg);
          const hs = g.horse({ h: H, detail: 'low', pose: { base: pose } });
          if (ridden) g.withLod('mid', () => { g.push().at(0, H * 0.92 - H * 0.48, 0).scale(1, 1, 1); g.figure({ h: H * 1.02, pose: { base: 'ride' }, detail: 'low', dress: 'frock', seed: 3 }); g.pop(); });
          g.pop();
          return hs;
        });
      },
      steps(m) {
        for (let i = 0; i < m; i++) for (let k = -3; k <= 3; k++) place((k * (w - 0.34)) / 7, lo - 0.02 + i * 0.045 * ih, 0.3, () => g.box({ w: (w - 0.34) / 7 + 0.005, h: 0.055 * ih, d: 0.3 * (1 - i * 0.28) }));
      },
      arcade(m) {
        for (let i = 0; i < m; i++) {
          const x = U(((i + 0.5) / m) * 2 - 1), a = (w * 0.33) / m;
          const arc = Array.from({ length: 7 }, (_, j) => [Math.cos((j / 6) * Math.PI) * a, 0.66 * ih + Math.sin((j / 6) * Math.PI) * a, 0.05]);
          place(x, lo, 0.2, () => line([[a, 0.12 * ih, 0.05], ...arc, [-a, 0.12 * ih, 0.05]], 0.045, 0.04));
        }
        for (let k = -3; k <= 3; k++) place((k * (w - 0.34)) / 7, lo + 0.9 * ih, 0.35, () => g.box({ w: (w - 0.34) / 7 + 0.005, h: 0.04, d: 0.12 }));
      },
      bridge() {
        for (let i = -5; i <= 5; i++) place(U(i / 5.4), lo + 0.3 * ih, 0.3, () => {
          g.box({ w: 0.075, h: 0.32 * ih, d: 0.18 });
          line([[-0.12, 0.32 * ih, 0.05], [-0.05, 0.4 * ih, 0.05], [0.05, 0.4 * ih, 0.05], [0.12, 0.32 * ih, 0.05]], 0.03, 0.03);
          g.box({ w: (w - 0.5) / 10.6, h: 0.045, d: 0.22, y: 0.42 * ih });
        });
        // the train: an engine with its tall funnel and four carriages
        for (let i = 0; i < 4; i++) place(U(-0.62 + i * 0.27), lo + 0.75 * ih, 0.5, () => g.box({ w: 0.3, h: 0.12, d: 0.16 }));
        place(U(0.46), lo + 0.75 * ih, 0.5, () => {
          g.box({ w: 0.3, h: 0.08, d: 0.18 });
          g.box({ w: 0.1, h: 0.15, d: 0.16, x: -0.1 });
          g.lathe({ profile: [[0.022, 0.06], [0.022, 0.2], [0.045, 0.24], [0.045, 0.26], [0, 0.26]], x: 0.1, z: 0.08, segments: 8 });
        });
      },
      church(u) {
        place(U(u + 0.24), lo + 0.3 * ih, 0.1, () => {
          g.box({ w: 1.35, h: 0.34 * ih, d: 0.16 });
          for (let i = -4; i <= 4; i++) g.box({ w: 0.05, h: 0.18 * ih, d: 0.24, x: i * 0.145, y: 0.06 * ih });
          for (const [x, a, y] of [[-0.42, 0.13, 0.34], [0.1, 0.17, 0.34], [0.5, 0.12, 0.34]]) g.lathe({ profile: [[a * 0.9, y * ih], [a * 0.9, (y + 0.13) * ih], [a * 1.08, (y + 0.15) * ih], [a * 1.12, (y + 0.2) * ih], [a * 0.8, (y + 0.27) * ih], [a * 0.15, (y + 0.31) * ih], [0, (y + 0.36) * ih]], x, z: 0.04, segments: 14 });
        });
      },
      house(u) {
        place(U(u + 0.05), lo + 0.3 * ih, 0.2, () => {
          g.box({ w: 0.42, h: 0.22 * ih, d: 0.14 });
          for (let i = -2; i <= 2; i++) g.box({ w: 0.035, h: 0.2 * ih, d: 0.2, x: i * 0.09 });
          line([[-0.24, 0.23 * ih, 0.08], [0, 0.34 * ih, 0.08], [0.24, 0.23 * ih, 0.08], [-0.24, 0.23 * ih, 0.08]], 0.03, 0.03);
        });
      },
      carriage(u) {
        const wheel = (x, R) => place(U(u) + x, lo + R, 0.5, () => {
          line(Array.from({ length: 15 }, (_, i) => [Math.cos((i / 14) * 6.2832) * R, Math.sin((i / 14) * 6.2832) * R, 0.16]), 0.035, 0.02);
          for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI; line([[-Math.cos(a) * R, -Math.sin(a) * R, 0.16], [Math.cos(a) * R, Math.sin(a) * R, 0.16]], 0.016, 0.01); }
        });
        wheel(0.36, 0.23);
        wheel(-0.42, 0.16);
        place(U(u), lo + 0.2 * ih, 0.5, () => {
          // the hull of the calash, its folded hood, the splinter bar
          const hull = [[-0.2, 0.2], [-0.17, 0.05], [-0.06, -0.03], [0.12, -0.04], [0.28, 0.04], [0.4, 0.16], [0.44, 0.27], [0.24, 0.22], [0.0, 0.2]].map(([x, y]) => [x, y, 0]);
          const mid = [0.1, 0.1, 0.17], at = (k, z) => hull.map(([x, y]) => [mid[0] + (x - mid[0]) * k, mid[1] + (y - mid[1]) * k, z]);
          grid(g, F, [at(1, 0), at(1, 0.12), at(0.8, 0.17), at(0.02, 0.17)], { closed: true });
          for (let i = 0; i < 3; i++) line([[0.22, 0.26 + i * 0.03, 0.15], [0.4, 0.3 + i * 0.03, 0.15], [0.56, 0.34 + i * 0.028, 0.1]], 0.035, 0.035);
          line([[-0.72, -0.02, 0.1], [-0.5, 0.0, 0.1], [-0.36, 0.08, 0.1], [-0.16, 0.02, 0.1]], 0.04, 0.03);
          g.box({ w: 0.2, h: 0.12, d: 0.2, x: -0.32, y: 0.1 });
        });
      },
    };
    sc.draw(q);
  };
}

/**
 * A cast-iron lamp standard: a square pedestal with a panel of leaves on each face, a bulb between four horns, a fluted
 * shaft in rings, five crowned lanterns.
 */
function lampStandard(g, k, M) {
  const H = LAMP.h;
  if (g.far) {
    g.mat(M.iron).flood(0.5);
    g.box({ w: 0.8, h: 1.5, d: 0.8, open: 'b' });
    g.box({ w: 0.22, h: H - 2.6, d: 0.22, y: 1.5, open: 'bt' });
    g.mat(M.lamp);
    for (let i = 0; i < 4; i++) {
      const a = ((i + 0.5) * Math.PI) / 2;
      g.box({ w: 0.36, h: 0.5, d: 0.36, x: Math.sin(a) * 0.76, y: H - 1.5, z: Math.cos(a) * 0.76, open: 'b' });
    }
    g.box({ w: 0.4, h: 0.6, d: 0.4, y: H - 0.95, open: 'b' });
    return;
  }
  g.push();
  g.mat(M.iron).flood(0.5);
  tier(g, boxPlan(0.7, 0.7), g.near ? [[0.17, 0], [0.17, 0.09], [0.1, 0.15], [0.07, 0.24], [0, 0.3], [0, 1.0], [0.04, 1.03], [0.05, 1.1], [0.13, 1.17], [0.13, 1.23]] : [[0.17, 0], [0.05, 0.26], [0, 0.3], [0, 1.0], [0.13, 1.17], [0.13, 1.23]], { cap: true });
  const F = finishOf(g, 6);
  if (g.near) {
    for (let i = 0; i < 4; i++) {
      g.push().rotY(i * 90);
      for (const [w, h, x, y] of [[0.56, 0.03, 0, 0.36], [0.56, 0.03, 0, 0.91], [0.03, 0.52, -0.265, 0.39], [0.03, 0.52, 0.265, 0.39]]) g.box({ w, h, d: 0.03, x, y, z: 0.36, open: 'k' });
      for (const s of [-1, 1]) for (const v of [-1, 1]) {
        const q = (x, y) => [s * x, 0.65 + v * y, 0.362];
        g.tube({ path: [q(0.03, 0.05), q(0.06, 0.15), q(0.14, 0.2), q(0.21, 0.14), q(0.17, 0.06), q(0.11, 0.09)], r: 0.024, segments: 3 });
      }
      g.push().at(0, 0.65, 0.35).rotX(90);
      g.lathe({ profile: [[0.09, 0], [0.07, 0.035], [0.0, 0.055]], segments: 7 });
      g.pop();
      g.pop();
    }
    // the four horns of leaves that spread from the corners of the bulb
    for (let i = 0; i < 4; i++) {
      const a = ((i + 0.5) * Math.PI) / 2, D = [Math.sin(a), 0, Math.cos(a)], p = (r, y) => [D[0] * r, y, D[2] * r];
      ribbon(g, F, [p(0.24, 1.22), p(0.36, 1.34), p(0.42, 1.52), p(0.4, 1.72), p(0.46, 1.86), p(0.55, 1.9), p(0.57, 1.83)], (t) => 0.3 * (1 - t) + 0.05, 0.06, [D[2], 0, -D[0]], { flutes: 2 });
    }
  }
  if (!g.near) {
    g.lathe({ profile: [[0.42, 1.23], [0.35, 1.6], [0.17, 1.92], [0.25, 2.12], [0.12, 2.48]], segments: 6 });
    g.lathe({ profile: [[0.105, 2.48], [0.09, H - 2.2], [0.19, H - 2.0], [0.08, H - 1.7], [0.05, H - 1.0]], segments: 5 });
  } else {
    g.lathe({ profile: [[0.42, 1.23], [0.42, 1.3], [0.33, 1.36], [0.37, 1.5], [0.36, 1.66], [0.24, 1.82], [0.17, 1.92], [0.2, 2.02], [0.26, 2.12], [0.22, 2.24], [0.14, 2.34], [0.17, 2.42], [0.12, 2.48]], segments: 12, lobes: 6, lobeDepth: 0.06 });
    g.lathe({ profile: [[0.105, 2.48], [0.1, 3.1], [0.14, 3.14], [0.14, 3.22], [0.095, 3.26], [0.085, H - 2.2], [0.15, H - 2.12], [0.2, H - 2.0], [0.12, H - 1.86], [0.09, H - 1.7], [0.08, H - 1.12], [0.13, H - 1.05], [0.05, H - 1.0]], segments: 10, lobes: 10, lobeDepth: 0.05 });
  }
  const lantern = (x, y, z, s) => {
    g.mat(M.lamp);
    if (!g.near) {
      g.lathe({ profile: [[0.12 * s, y], [0.2 * s, y + 0.46 * s]], x, z, sides: 5 });
      g.mat(M.iron);
      g.lathe({ profile: [[0, y - 0.1 * s], [0.13 * s, y]], x, z, sides: 5 });
      g.lathe({ profile: [[0.235 * s, y + 0.45 * s], [0.09 * s, y + 0.68 * s], [0, y + 0.88 * s]], x, z, sides: 5 });
      return;
    }
    g.lathe({ profile: [[0.12 * s, y], [0.2 * s, y + 0.46 * s], [0.0, y + 0.47 * s]], x, z, sides: 6 });
    g.mat(M.iron);
    g.lathe({ profile: [[0.0, y - 0.1 * s], [0.07 * s, y - 0.06 * s], [0.135 * s, y]], x, z, sides: 6 });
    g.lathe({ profile: [[0.235 * s, y + 0.44 * s], [0.23 * s, y + 0.5 * s], [0.12 * s, y + 0.62 * s], [0.08 * s, y + 0.7 * s], [0.09 * s, y + 0.75 * s], [0.02 * s, y + 0.8 * s], [0.015 * s, y + 0.92 * s]], x, z, sides: 6 });
    if (g.near) for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6, c = 1.1;
      g.tube({ path: [[x + Math.sin(a) * 0.125 * s * c, y, z + Math.cos(a) * 0.125 * s * c], [x + Math.sin(a) * 0.205 * s * c, y + 0.46 * s, z + Math.cos(a) * 0.205 * s * c]], r: 0.012 * s, segments: 3 });
      if (i % 2 === 0) g.box({ w: 0.03 * s, h: 0.1 * s, d: 0.03 * s, x: x + Math.sin(a) * 0.21 * s, y: y + 0.5 * s, z: z + Math.cos(a) * 0.21 * s, open: 'b' });
    }
  };
  for (let i = 0; i < 4; i++) {
    const a = ((i * 90 + 45) * Math.PI) / 180, D = [Math.sin(a), Math.cos(a)], p = (r, y) => [D[0] * r, y, D[1] * r];
    g.mat(M.iron);
    // an S of two scrolls carries each lantern
    if (g.near) ribbon(g, finishOf(g, 6), [p(0.1, H - 1.95), p(0.3, H - 2.12), p(0.55, H - 2.02), p(0.78, H - 1.8), p(0.8, H - 1.62), p(0.7, H - 1.6), p(0.66, H - 1.7), p(0.72, H - 1.76)], 0.05, 0.05, [D[1], 0, -D[0]], { flutes: 1 });
    if (g.near) ribbon(g, finishOf(g, 6), [p(0.1, H - 1.7), p(0.24, H - 1.62), p(0.36, H - 1.75), p(0.3, H - 1.9), p(0.22, H - 1.83)], 0.04, 0.035, [D[1], 0, -D[0]], { flutes: 1 });
    else g.tube({ path: [p(0.08, H - 1.95), p(0.45, H - 2.05), p(0.76, H - 1.56)], r: 0.035, segments: 3 });
    lantern(D[0] * 0.76, H - 1.5, D[1] * 0.76, 0.95);
  }
  lantern(0, H - 0.92, 0, 1.05);
  g.pop();
}

/** A flat bar bent along the points `[x, y]` at the depth `z`, seen from both sides: the thin castings of a frieze. `w` its width, a number or one for each point. */
function fret(p, pts, w, z) {
  const n = pts.length, off = pts.map((q, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], l1 = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, l2 = Math.hypot(b[0] - q[0], b[1] - q[1]) || 1;
    const u = i ? [(q[0] - a[0]) / l1, (q[1] - a[1]) / l1] : [(b[0] - q[0]) / l2, (b[1] - q[1]) / l2], v = i < n - 1 ? [(b[0] - q[0]) / l2, (b[1] - q[1]) / l2] : u;
    const m = [-(u[1] + v[1]), u[0] + v[0]], c = Math.max(0.5, 1 + u[0] * v[0] + u[1] * v[1]);
    const b2 = (Array.isArray(w) ? w[i] : w) * 0.5;
    return [(m[0] / c) * b2, (m[1] / c) * b2];
  });
  for (const s of [1, -1]) {
    let v0 = 0;
    pts.forEach((q, i) => {
      const v = p.vert(q[0] + off[i][0], q[1] + off[i][1], z, 0, 0, s);
      if (!i) v0 = v;
      p.vert(q[0] - off[i][0], q[1] - off[i][1], z, 0, 0, s);
    });
    for (let i = 0; i + 1 < n; i++) {
      const a = v0 + 2 * i;
      if (s > 0) { p.tri(a, a + 1, a + 3); p.tri(a, a + 3, a + 2); } else { p.tri(a, a + 3, a + 1); p.tri(a, a + 2, a + 3); }
    }
  }
}

/**
 * The cast-iron railing, after the photographs [K]: square posts with pine cones, turned balusters 18 cm apart between a frieze of
 * the Greek key and a low band of arches, a scroll of leaves running through them at half height; a flat stone kerb.
 */
function railing(g, k, M, paving) {
  const n = RAIL.n, half = RAIL.r * Math.sin(Math.PI / n), rb = RAIL.r * Math.cos(Math.PI / n), K = 0.1;
  g.push().at(RAIL.x, 0, RAIL.z);
  g.mat(paving).flood(0.25);
  g.lathe({ profile: [[RAIL.r + 0.22, 0], [RAIL.r + 0.22, K], [RAIL.r - 0.22, K], [RAIL.r - 0.22, 0.04], [0, 0.04]].slice(0, g.far ? 3 : 5), segments: g.far ? 16 : n });
  if (g.far) {
    g.pop();
    return;
  }
  g.mat(M.iron).flood(0.5);
  const post = g.part((p) => {
    p.mat(M.iron).flood(0.5);
    if (g.near) p.box({ w: 0.17, h: 0.17, d: 0.17, open: 'b' });
    p.box({ w: 0.125, h: g.near ? 0.86 : 1.03, d: 0.125, y: g.near ? 0.17 : 0, open: 'bt' });
    p.box({ w: 0.165, h: 0.1, d: 0.165, y: 1.03, open: g.near ? '' : 'b' });
    if (g.near) for (const s of [1, -1]) for (const y of [0.24, 0.72]) p.box({ w: 0.07, h: 0.24, d: 0.02, y, z: s * 0.07, open: s > 0 ? 'k' : 'f' });
    if (g.near) p.lathe({ profile: [[0.05, 1.13], [0.035, 1.16], [0.062, 1.2], [0.058, 1.26], [0.035, 1.31], [0.0, 1.34]], segments: 7 });
    else p.lathe({ profile: [[0.06, 1.13], [0.0, 1.34]], segments: 4 });
  });
  const w = half - 0.07;
  const bay = g.part((p) => {
    p.mat(M.iron).flood(0.5);
    const bar = (y, h, d) => p.box({ w: 2 * w, h, d, y, open: 'lr' });
    bar(1.06, 0.035, 0.09);
    bar(0.05, 0.03, 0.05);
    if (!g.near) {
      bar(0.92, 0.12, 0.03);
      return;
    }
    bar(0.925, 0.022, 0.04);
    bar(0.155, 0.02, 0.04);
    // the Greek key
    const u = 0.19, m = Math.round((2 * w) / u), U = (2 * w) / m, y0 = 0.945, y1 = 1.05;
    for (let i = 0; i < m; i++) {
      const x = -w + i * U;
      fret(p, [[x + 0.02, y0], [x + 0.02, y1 - 0.012], [x + U * 0.8, y1 - 0.012], [x + U * 0.8, y0 + 0.028]], 0.022, 0);
    }
    // the band of arches at the foot
    const ar = [], na = 24;
    for (let i = 0; i <= na; i++) ar.push([-w + (2 * w * i) / na, i % 2 ? 0.145 : 0.085]);
    fret(p, ar, 0.022, 0);
    // the turned balusters
    const nb = 16;
    for (let i = 0; i < nb; i++) {
      p.lathe({ profile: [[0.026, 0.165], [0.015, 0.26], [0.014, 0.87], [0.027, 0.925]], segments: 3, x: -w + ((i + 0.5) * 2 * w) / nb });
    }
    // the scroll of leaves: a stem that waves up and down, a curl rolled up in every bend, two leaves at every turn
    const c = 8, L = (2 * w) / c, Y = 0.53, rx = L * 0.5, ry = 0.135;
    for (let i = 0; i < c; i++) {
      const s = i % 2 ? -1 : 1, x = -w + (i + 0.5) * L, at = (deg, k) => [x + Math.cos((deg * Math.PI) / 180) * rx * k, Y + s * Math.sin((deg * Math.PI) / 180) * ry * k];
      fret(p, [180, 135, 90, 45, 0].map((d) => at(d, 1)), 0.03, 0.03);
      const sp = [], wd = [];
      for (let q = 0; q <= 7; q++) {
        const e = q / 7;
        sp.push(at(75 - 455 * e, 0.98 - 0.78 * Math.pow(e, 0.8)));
        wd.push(q === 7 ? 0.05 : 0.044 - 0.018 * e);
      }
      fret(p, sp, wd, 0.036);
      for (const v of [-1, 1]) fret(p, [[x + rx - v * 0.01, Y], [x + rx + v * 0.045, Y + v * s * 0.085], [x + rx + v * 0.012, Y + v * s * 0.17]], [0.02, 0.055, 0.004], 0.026);
    }
  });
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, b = ((i + 0.5) / n) * Math.PI * 2;
    g.put(post, Math.sin(a) * RAIL.r, K, Math.cos(a) * RAIL.r, (a * 180) / Math.PI);
    g.put(bay, Math.sin(b) * rb, K, Math.cos(b) * rb, (b * 180) / Math.PI);
  }
  g.pop();
}

/** The skin of the bronze under the cornice, and that of the horse and the rider above it, open to the rain. */
const SHELTERED = { dark: '#363A33', worn: '#5D6256', green: '#678F80', edge: 0.6, run: 0.3, scale: 1.5 };
const OPEN = { dark: '#465049', worn: '#7D8979', green: '#82AC9C', edge: 1, run: 0.95, scale: 1.1 };

/** A leaf hanging from the cornice, out from the wall and down: `x` along it, turned by `rot` degrees, `l` long. */
function blade(g, F, x, rot, l) {
  const a = (rot * Math.PI) / 180, P = [], S = [Math.cos(a), Math.sin(a)];
  for (const [t, w, z] of [[0, 0.018, 0.02], [0.35, 0.046, 0.1], [0.72, 0.036, 0.12], [1, 0.004, 0.09]]) {
    const c = [x + Math.sin(a) * l * t, -Math.cos(a) * l * t];
    P.push([-1, 0, 1].map((e) => [c[0] + S[0] * w * e, c[1] + S[1] * w * e, z + (e ? 0 : 0.014)]));
  }
  grid(g, F, P, { closed: false });
}

/** A wall point of an oval side: `side` 0 = front, 1 = +x, 2 = back, 3 = −x; `u` metres to the right of its middle as one faces it. */
const wallAt = (a, b, side, off = 0, e = 2) => (u) => {
  const front = side % 2 === 0, A = front ? a : b, B = front ? b : a;
  const x = Math.max(-0.999, Math.min(0.999, u / A)), y = Math.pow(1 - Math.pow(Math.abs(x), e), 1 / e);
  const q = [A * x, B * y], n = [(Math.sign(x) * Math.pow(Math.abs(x), e - 1)) / A, Math.pow(y, e - 1) / B], l = Math.hypot(n[0], n[1]);
  const c = [1, 0, -1, 0][side], d = [0, 1, 0, -1][side];
  const r = ([x, z]) => [x * c + z * d, z * c - x * d];
  const N = r([n[0] / l, n[1] / l]), P = r(q);
  return { p: [P[0] + N[0] * off, P[1] + N[1] * off], n: N };
};

export function build(k, env) {
  const g = k.geo(env);
  const M = k.M, near = g.near;
  const Q = {
    // (both granites and the quartzite are dull with age [K]: `polished` mirrors the blue sky, and the crimson turns purple)
    grey: k.mat(k.KIND.stone, '#5A5751', { param: 1, flood: 0.5 }),
    greyRough: k.mat(k.KIND.stone, '#57544F', { pattern: k.PATTERN.ashlar, param: 55, flood: 0.4 }),
    // night (life.md §10.2): the dark crimson quartzite stays a deep red under the wash; at the full weight it
    // read as a bright saturated red, the white marble as a white block [E], tuned on the night pictures
    crimson: k.mat(k.KIND.stone, '#692F28', { flood: 0.36 }),
    marble: k.mat(k.KIND.marble, '#CFCBC0', { flood: 0.8 }),
    // nearly black bronze; the green on it is laid by `verdigris` where the rain stands and runs [K: photographs]
    bronze: k.mat(k.KIND.patina, '#3D3D36', { flood: 0.78 }),
    // the horse and the rider, washed by the rain, are greener and lighter than the figures under the cornice [K]
    horse: k.mat(k.KIND.patina, '#5E6B61', { flood: 0.8 }),
    // the steps and the paving inside the railing: red granite, bush-hammered [K]
    red: k.mat(k.KIND.stone, '#8A5448', { flood: 0.3 }),
    paving: k.mat(k.KIND.stone, '#A07C70', { flood: 0.3 }),
    letters: k.mat(k.KIND.bronze, '#4A4638', { flood: 0.4 }),
    // the gilding of the letters is old and orange [K]: the common gold mirrors a blue sky and turns lemon here
    gilt: k.mat(k.KIND.gold, '#DE9A44', { flood: 1.4 }),
  };
  const body = ovalPlan(g, BODY[0], BODY[1], PIER.w, PIER.d, PIER.deg);
  const drum = ovalPlan(g, DRUM[0], DRUM[1], 0, 0, 45, DRUM_E);

  /* three steps of red granite, their corners cut */
  g.push().at(RAIL.x * 0.5, 0, RAIL.z * 0.5);
  for (let i = 0; i < (g.far ? 1 : STEP.n); i++) {
    const out = (STEP.n - 1 - i) * STEP.tread, hh = g.far ? STEP.n * STEP.h : STEP.h, y = i * STEP.h, P = boxPlan(2 * (STEP.x + out), 2 * (STEP.z + out), STEP.cut + out * 0.6);
    g.mat(Q.red);
    tier(g, P, g.near ? [[0, y], [0, y + hh - 0.035], [0.025, y + hh - 0.03], [0.025, y + hh]] : [[0, y], [0, y + hh]]);
    g.mat(Q.paving);
    tier(g, P, [[g.near ? 0.025 : 0, y + hh], [i === STEP.n - 1 || g.far ? -2.6 : -STEP.tread - 0.02, y + hh]]);
  }
  g.pop();

  g.push().at(0, RISE, 0);
  /* the grey Serdobol granite: a high plain step, and the socle of raised panels */
  g.mat(Q.greyRough);
  tier(g, body, [[1.35, -0.1], [1.35, 0.72], [1.28, 0.8], [0.85, 0.8]]);
  g.mat(Q.grey);
  tier(g, body, [[0.95, 0.8], [0.95, 0.88], [0.86, 0.92], [0.86, T1 - 0.14], [0.95, T1 - 0.1], [0.95, T1], [0.3, T1]]);
  // one long panel on a pier, three on the wall between two piers
  if (near) alongFaces(body, 0.86, (l) => (l < 1.2 ? 0 : l < 3.1 ? 1 : 3), (x, z, deg, pitch) => {
    const hw = Math.min(pitch - 0.3, 2.3) / 2;
    g.push().at(x, 1.28, z).rotY(deg);
    // a frame, and in it a field rising like the back of a wedge
    for (const [w, h, y, px] of [[2 * hw + 0.16, 0.05, -0.33, 0], [2 * hw + 0.16, 0.05, 0.28, 0], [0.05, 0.56, -0.28, -hw - 0.055], [0.05, 0.56, -0.28, hw + 0.055]]) g.box({ w, h, d: 0.08, x: px, y, open: 'k' });
    const R = (a, b, c) => [[-a, -b, c], [a, -b, c], [a, b, c], [-a, b, c]], o = R(hw, 0.24, 0.0), q = R(hw, 0.24, 0.035), t = R(hw - 0.14, 0.1, 0.095);
    for (const [A, B] of [[o, q], [q, t]]) for (let i = 0; i < 4; i++) g.quad(A[i], A[(i + 1) % 4], B[(i + 1) % 4], B[i]);
    g.quad(...t);
    g.pop();
  });

  /* the crimson Shoksha quartzite */
  g.mat(Q.crimson);
  // the ledge runs on under the drum: from the air one looks down behind the women
  if (g.far) {
    tier(g, body, [[0.62, T1], [0, T1 + 1.02], [0, T2 - 0.46]]);
    tier(g, body, [[0, T2 - 0.46], [0.42, T2 - 0.25], [0.42, T2]], { cap: true });
  } else tier(g, body, [[0.62, T1], [0.62, T1 + 0.16], [0.5, T1 + 0.2], [0.44, T1 + 0.68], [0.5, T1 + 0.74], [0.3, T1 + 0.84], [0.12, T1 + 0.98], [0, T1 + 1.02], [0, T2 - 0.62], [0.07, T2 - 0.58], [0.07, T2 - 0.46], [0.24, T2 - 0.44], [0.36, T2 - 0.3], [0.42, T2 - 0.14], [0.42, T2]], { cap: true });
  if (near) {
    const flute = g.part((p) => {
      p.mat(Q.crimson);
      // a round-headed niche in a raised frame
      const arch = (w, y0, y1, z) => [[-w, y0], [-w, y1 - w], [-w * 0.62, y1 - w * 0.24], [0, y1], [w * 0.62, y1 - w * 0.24], [w, y1 - w], [w, y0]].map(([x, y]) => [x, y, z]);
      const R = [arch(0.115, 0, 0.47, 0), arch(0.115, 0, 0.47, 0.045), arch(0.078, 0.035, 0.425, 0.045), arch(0.07, 0.04, 0.415, 0.012)];
      for (let j = 0; j < 3; j++) for (let i = 0; i < 7; i++) { const k = (i + 1) % 7; if (j || i < 6) p.quad(R[j][k], R[j][i], R[j + 1][i], R[j + 1][k]); }
      for (let i = 1; i < 6; i++) { const [a, b, c] = [R[3][0], R[3][i + 1], R[3][i]].map((q) => p.vert(q[0], q[1], q[2], 0, 0, 1)); p.tri(a, b, c); }
    });
    alongFaces(body, 0.46, (l) => (l < 0.4 ? 0 : Math.floor(l / 0.29)), (x, z, deg) => g.put(flute, x, T1 + 0.21, z, deg));
    alongFaces(body, 0.13, (l) => Math.max(1, Math.round(l / 0.2)), (x, z, deg) => {
      g.push().at(x, T2 - 0.58, z).rotY(deg);
      g.box({ w: 0.1, h: 0.13, d: 0.13, open: 'kt' });
      g.pop();
    });
  }

  /* the four reliefs with their dates */
  g.mat(Q.bronze);
  const cast = g.nv;
  const F = finishOf(g, 4);
  for (let s = 0; s < 4; s++) {
    const w = s % 2 ? 3.5 : 2.95, h = 1.66, y = T1 + 1.09, sc = SCENES[s], at = wallAt(BODY[0], BODY[1], s, g.far ? 0.12 : 0);
    g.mat(Q.bronze);
    reliefOn(g, F, at, w, h, y, {}, crowd(g, F, sc, w, h));
    if (near) {
      g.push().rotY(s * 90);
      g.box({ w: 0.42, h: 0.17, d: 0.1, y: y + h - 0.14, z: (s % 2 ? BODY[0] : BODY[1]) + 0.1, open: 'k' });
      g.text({ text: sc.date, h: 0.1, x: 0, y: y + h - 0.105, z: (s % 2 ? BODY[0] : BODY[1]) + 0.155, mat: Q.letters, align: 'center', bold: true });
      g.pop();
    }
  }

  /* the marble drum: an oval step, the band of the swag, a torus, the die, the fluted frieze, the cornice */
  verdigris(g, cast, { ...SHELTERED, edge: 0.3, run: 0.12 });
  const marble = g.nv;
  g.mat(Q.marble);
  // (courses in the height of the die and of the band only so that the stains have vertices to run on)
  const die = near ? [0.2, 0.4, 0.6, 0.8].map((t) => [0, T2 + 1.34 + t * (TOP - 2.7 - T2)]) : [];
  tier(g, drum, [[0.75, T2], [0.75, T2 + 0.12], [0.45, T2 + 0.16], [0.42, T2 + 0.28], [0.26, T2 + 0.33], [0.12, T2 + 0.38], ...(near ? [[0.12, T2 + 0.7]] : []), [0.12, T2 + 1.06], [0.21, T2 + 1.1], [0.23, T2 + 1.17], [0.2, T2 + 1.24], [0.1, T2 + 1.27], [0, T2 + 1.34], ...die, [0, TOP - 1.36], [0.09, TOP - 1.3], [0.09, TOP - 1.2], [0.0, TOP - 1.16], [0.0, TOP - 0.62], [0.12, TOP - 0.55], [0.2, TOP - 0.36], [0.36, TOP - 0.26], [0.38, TOP - 0.13]]);
  if (near) {
    const rib = g.part((p) => {
      p.mat(Q.marble);
      p.box({ w: 0.055, h: 0.44, d: 0.06, open: 'bk' });
    });
    along(drum, 0.02, 0.13, (x, z, deg) => g.put(rib, x, TOP - 1.13, z, deg));
  }
  // the water that comes off the bronze: green under the plate and on the steps, brown in between
  stained(g, marble, '#8FA392', (x, y) => { const e = y - RISE; return 0.55 * smooth(TOP - 0.9, TOP - 0.2, e) + 0.6 * (1 - smooth(T2 + 0.3, T2 + 0.75, e)); });
  stained(g, marble, '#A39478', (x, y) => { const e = y - RISE; return 0.5 * smooth(T2 + 0.4, T2 + 1.0, e) * (1 - smooth(TOP - 1.3, TOP - 0.5, e)) + 0.2; });

  /* the bronze on it: scrolls behind the figures, festoons, trophies, the eagle and the words in front */
  g.mat(Q.horse);
  let skin = g.nv;
  tier(g, drum, [[0.39, TOP - 0.13], [0.4, TOP - 0.03], [0.36, TOP], [0.02, TOP]], { cap: true });
  verdigris(g, skin, { ...OPEN, edge: 0.8 });
  g.mat(Q.bronze);
  skin = g.nv;
  const B = finishOf(g, 5);
  // the row of leaves that hangs under the cornice
  if (!g.far) {
    const sprig = g.part((p) => {
      p.mat(Q.bronze);
      const L = finishOf(p, 5);
      if (near) for (const [x, r, l] of [[-0.05, 32, 0.2], [0.05, -30, 0.2], [0, 4, 0.25]]) blade(p, L, x, r, l);
      else p.box({ w: 0.44, h: 0.2, d: 0.1, y: -0.2, open: 'kt' });
    });
    along(drum, 0.12, near ? 0.17 : 0.44, (x, z, deg) => g.put(sprig, x, TOP - 0.36, z, deg));
  }
  for (const v of VIRTUES) {
    const u = (PIER.deg * Math.PI) / 180, D = [v.sx * Math.sin(u), 0, v.sz * Math.cos(u)], X = [D[2], 0, -D[0]];
    const p = (r, y) => [D[0] * r, y, D[2] * r];
    if (!g.far) {
      // the scroll: up the drum, out under the cornice and rolled in over her head
      const way = [p(2.2, T2 + 0.5), p(2.16, 6.5), p(2.2, 7.5), p(2.34, 8.4), p(2.62, 9.02), p(3.0, 9.3), p(3.36, 9.24), p(3.52, 8.98), p(3.42, 8.74), p(3.2, 8.72), p(3.1, 8.9), p(3.2, 9.02), p(3.3, 8.95)], n = near ? 24 : 8, W = [];
      for (let i = 0; i <= n; i++) W.push(chainAt(way, (i / n) * (way.length - 1)).p);
      ribbon(g, B, W, (t) => 0.78 + 0.14 * smooth(0.4, 0.7, t), 0.15, X, { flutes: 3 });
      // the leaves that crown it, their tips drooping, and those that climb along its sides
      for (const e of near ? [-0.62, 0, 0.62] : [0]) acanthus(g, B, p(2.35, 9.5).map((c, i) => c + X[i] * e * 0.42), norm(add(D, add(mul(X, e * 0.55), [0, 0.5, 0]))), norm([D[0] * 0.25, -1, D[2] * 0.25]), 1.0, 0.5, { curl: 0.62, blunt: true });
      if (near) for (const e of [-1, 1]) for (const [y, l] of [[8.1, 0.85], [7.5, 0.85]]) acanthus(g, B, p(2.0, y - 0.42).map((c, i) => c + X[i] * e * 0.4), norm([X[0] * e * 0.22 + D[0] * 0.08, 1, X[2] * e * 0.22 + D[2] * 0.08]), norm([X[0] * e * 0.75 + D[0] * 0.65, 0, X[2] * e * 0.75 + D[2] * 0.65]), l, 0.26, { curl: 0.3, blunt: true, few: true });
    } else {
      // from afar two slabs: the climb up the drum and the head of the scroll over hers
      g.push().rotY((Math.atan2(D[0], D[2]) * 180) / Math.PI);
      g.box({ w: 0.8, h: 3.4, d: 0.3, y: T2 + 0.4, z: 2.22, open: 'bt' });
      g.box({ w: 0.9, h: 0.55, d: 1.3, y: T2 + 3.55, z: 2.75 });
      g.pop();
    }
    // the woman herself
    g.push().at(D[0] * 4.12, T2, D[2] * 4.12).rotY(v.sx * (v.sz > 0 ? PIER.deg - 2 : 180 - PIER.deg + 2));
    if (!drawSculpt(g, env, v.name, { far: v.far })) g.figure({ h: VIRTUE_H, female: true, pose: 'seated', seat: true, robe: 'long', cloak: true, ...v.kit });
    g.pop();
  }
  verdigris(g, skin, SHELTERED);
  for (let s = 0; s < 4; s++) {
    skin = g.nv;
    const at = wallAt(DRUM[0], DRUM[1], s, 0.06, DRUM_E), hw = s % 2 ? 1.35 : 0.82, y = T2 + 1.0;
    const a = at(-hw), b = at(hw), m = at(0);
    // the swag and the arms are bent to the curve of the wall; without their files the ornament of the kit stands in
    const carved = (name, y0, scale, off) => {
      const from = g.nv;
      g.push().at(0, y0, 0).scale(...scale);
      const got = !g.far && drawSculpt(g, env, name);
      g.pop();
      if (got) bendOn(g, from, wallAt(DRUM[0], DRUM[1], s, off, DRUM_E));
      return got;
    };
    if (!g.far && !carved('garland', T2 + 0.4, s % 2 ? [1.12, 1.12, 1.1] : [0.74, 0.86, 0.9], 0.11)) {
      if (s % 2) for (const [q, r] of [[a, m], [m, b]]) festoon(g, B, [q.p[0], y, q.p[1]], [r.p[0], y, r.p[1]], 0.5, 0.17, [m.n[0], 0, m.n[1]], { seed: 3 + s, n: 24 });
      else festoon(g, B, [a.p[0], y, a.p[1]], [b.p[0], y, b.p[1]], 0.62, 0.19, [m.n[0], 0, m.n[1]], { seed: 3 + s, n: 34 });
    }
    const arms = s > 0 && carved('trophy', T2 + 1.36, s % 2 ? [1.42, 1.13, 1.05] : [0.98, 1, 0.9], -0.01);
    g.push().at(m.p[0], 0, m.p[1]).rotY(s * 90);
    if (s) {
      if (!arms) {
        g.at(0, T2 + 1.5, -0.02);
        armsTrophy(g, B, 2.1, { w: s % 2 ? 2.9 : 2.0 });
      }
    } else if (!g.far) {
      // the imperial eagle: its crown stands above the cornice
      g.push().at(0, 8.12, 0.24);
      g.eagle({ h: 2.3, heads: 2, crown: true, detail: near ? 'high' : 'low' });
      // the shield of Moscow on its breast
      if (near) {
        g.push().at(0, 0.98, 0.3).rotX(-6);
        const e = (k, z) => [[-0.23, 0.3], [0.23, 0.3], [0.23, -0.12], [0.12, -0.25], [0, -0.32], [-0.12, -0.25], [-0.23, -0.12]].map(([x, y]) => [x * k, y * k, z]);
        grid(g, B, [e(1, -0.12), e(1, 0.03), e(0.9, 0.045), e(0.86, 0.02), e(0.03, 0.02)], { closed: true, flip: true });
        g.withLod('mid', () => { g.push().at(0, -0.17, 0.02).rotY(-90).scale(0.45, 1, 1); g.horse({ h: 0.21, detail: 'low', pose: { base: 'trot' } }); g.pop(); });
        g.pop();
      }
      g.pop();
      verdigris(g, skin, SHELTERED);
      if (near) {
        g.mat(Q.letters);
        // letter by letter round the curve of the wall
        for (const [t, y0, h] of [['НИКОЛАЮ I', 7.72, 0.25], ['ИМПЕРАТОРУ', 7.36, 0.24], ['ВСЕРОССІЙСКОМУ.', 7.02, 0.21], ['1859.', 6.66, 0.24]]) {
          const wd = (c) => h * (c === 'I' || c === 'І' || c === '.' || c === ' ' || c === '1' ? 0.42 : c === 'М' ? 0.92 : 0.74);
          let u = -[...t].reduce((q, c) => q + wd(c), 0) / 2;
          for (const c of t) {
            const e = at(u + wd(c) / 2);
            u += wd(c);
            if (c === ' ') continue;
            // `at` stands at the middle of the wall in the frame of the monument
            g.push().at(e.p[0] - m.p[0], 0, e.p[1] - m.p[1]).rotY((Math.atan2(e.n[0], e.n[1]) * 180) / Math.PI);
            g.text({ text: c, h, x: 0, y: y0, z: -0.045, mat: Q.gilt, align: 'center', bold: true });
            g.pop();
          }
        }
        g.mat(Q.bronze);
      }
    } else {
      // from afar the eagle is a body and two spread wings
      g.box({ w: 0.55, h: 2.2, d: 0.3, y: 8.12, z: 0.2 });
      g.box({ w: 1.75, h: 0.85, d: 0.12, y: 8.85, z: 0.2 });
      verdigris(g, skin, SHELTERED);
    }
    if (s) verdigris(g, skin, SHELTERED);
    g.pop();
  }
  // the crowned cartouches on the piers, the gilt cipher in their middle
  for (const v of VIRTUES) {
    const u = (PIER.deg * Math.PI) / 180;
    g.push().at(v.sx * Math.sin(u) * PIER.d, T1 + 1.03, v.sz * Math.cos(u) * PIER.d).rotY(v.sx * (v.sz > 0 ? PIER.deg : 180 - PIER.deg));
    if (!g.far) {
      skin = g.nv;
      if (!drawSculpt(g, env, 'cartouche')) crownedShield(g, B, 1.62);
      verdigris(g, skin, SHELTERED);
      if (near) {
        g.text({ text: 'Н', h: 0.58, x: 0, y: 0.44, z: 0.05, mat: Q.gilt, align: 'center', bold: true, font: 'serif' });
        g.text({ text: 'I', h: 0.82, x: 0, y: 0.32, z: 0.09, mat: Q.gilt, align: 'center', bold: true, font: 'serif' });
        g.mat(Q.crimson);
        for (const e of [-1, 1]) g.box({ w: 0.055, h: 1.95, d: 0.05, x: e * 0.6, y: -0.06, open: 'k' });
        for (const y of [-0.115, 1.89]) g.box({ w: 1.255, h: 0.055, d: 0.05, y, open: 'k' });
      }
      g.mat(Q.bronze);
    }
    g.pop();
  }

  /* the statue */
  g.mat(Q.horse);
  skin = g.nv;
  g.push().at(0, TOP, -0.35);
  if (!drawSculpt(g, env, 'klodt-nicholas', { far: groupFar })) g.rider({ h: 3.6, pose: 'pesade', detail: 'medium', rider: { h: 3.86, robe: 'short', headdress: 'helmet', pose: { base: 'ride', armR: [20, 20, 80], armL: [25, 10, 80] } } });
  g.pop();
  verdigris(g, skin, OPEN);
  g.flood(1);
  g.pop();

  /* the railing and the four lamp standards */
  railing(g, k, M, Q.paving);
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    g.push().at(sx * LAMP.x + RAIL.x * 0.5, STEP.n * STEP.h, sz * LAMP.z + RAIL.z * 0.5);
    lampStandard(g, k, M);
    g.pop();
  }
  return g;
}

/** The pedestal and the railing are solid; the lamps are posts. */
export function collision(c) {
  const ring = (rx, rz, n = 20) => {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      pts.push([Math.sin(a) * rx, Math.cos(a) * rz]);
    }
    return pts;
  };
  for (let i = 0; i < STEP.n; i++) {
    const out = (STEP.n - 1 - i) * STEP.tread, P = boxPlan(2 * (STEP.x + out), 2 * (STEP.z + out), STEP.cut + out * 0.6).map(([x, z]) => [x + RAIL.x * 0.5, z + RAIL.z * 0.5]);
    c.ring(P, i * STEP.h, (i + 1) * STEP.h);
    c.floor(P, (i + 1) * STEP.h);
  }
  c.ring(ring(BODY[0] + 1.35, BODY[1] + 1.35), 0, RISE + 0.8);
  c.floor(ring(BODY[0] + 1.35, BODY[1] + 1.35), RISE + 0.8);
  c.ring(ring(BODY[0] + 0.7, BODY[1] + 0.6), 0, RISE + T2);
  c.floor(ring(BODY[0] + 0.7, BODY[1] + 0.6), RISE + T2);
  c.ring(ring(DRUM[0] + 0.2, DRUM[1] + 0.2), RISE + T2, RISE + TOP);
  c.floor(ring(DRUM[0] + 0.2, DRUM[1] + 0.2), RISE + TOP);
  const rail = ring(RAIL.r, RAIL.r, RAIL.n).map(([x, z]) => [x + RAIL.x, z + RAIL.z]);
  c.ring(rail, 0, 1.3);
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    c.cylinder({ x: sx * LAMP.x + RAIL.x * 0.5, z: sz * LAMP.z + RAIL.z * 0.5, r: 0.6, y0: 0, y1: STEP.n * STEP.h + LAMP.h, n: 6 });
  }
}
