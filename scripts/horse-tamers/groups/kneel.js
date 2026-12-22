/**
 * North-east corner: "The youth curbing the horse" (1850, cast 1849). The horse is all but mastered: it rises for the last
 * time with its neck arched, its chin drawn in and its head turned to the man; he is down on his right knee and holds it
 * with both hands on a rope.
 */
import { V, union, add, box, hash } from '../lib/sdf.js';
import { camera } from '../lib/camera.js';
import { horse, hooves, skin, lock } from '../lib/horse.js';
import { sheet, folds, strapOn, cast } from '../lib/drape.js';
import { man } from '../lib/man.js';
import { headstall, rope } from '../lib/tack.js';

export const CAM = camera({ eye: [-16.335, -0.65, -10.219], yaw: -121.48, pitch: -6.29, focal: 3476, cx: 480, cy: 320 });
const S = 1.22;
/** Points as read on the study picture (2.3 x, moved by 110, 30 px); `d` metres to the horse's left of its middle plane. */
const p = (x, y, d = 0) => CAM.at(x / 2.3 + 110, y / 2.3 + 30, d);

/** The horse stands to the left of the middle of the slab, to leave room for the man. */
const D = 0.11;

export function pose() {
  const q = (x, y, d = 0) => p(x, y, D + d), P = (x, y, d) => { const v = q(x, y, d); return [v[0], 0.082 * S, v[2]]; };
  return {
    s: S, muscle: 1.05, ribs: 0.1,
    trunk: [
      { top: q(1195, 420), bot: q(1185, 590), w: 0.15 },
      { top: q(870, 335), bot: q(1030, 655), w: 0.2 },
      { top: q(780, 350), bot: q(930, 690), w: 0.255 },
      { top: q(650, 385), bot: q(790, 740), w: 0.285, mid: 0.5 },
      { top: q(560, 405), bot: q(680, 740), w: 0.25, mid: 0.46 },
      { top: q(490, 445), bot: q(570, 770), w: 0.245, mid: 0.4 },
      { top: q(430, 500), bot: q(440, 660), w: 0.17 },
    ],
    neck: [
      { top: q(880, 330), bot: q(1215, 480), w: 0.2 },
      { top: q(960, 190, 0.07), bot: q(1200, 390, 0.03), w: 0.15 },
      { top: q(1080, 65, 0.16), bot: q(1215, 280, 0.06), w: 0.11 },
      { top: q(1210, 35, 0.19), bot: q(1228, 225, 0.07), w: 0.085 },
      { top: q(1310, 72, 0.09), bot: q(1250, 215, 0.05), w: 0.07 },
    ],
    head: { poll: q(1355, 118, -0.05), muzzle: q(1305, 400, -0.18), open: 1.5, ears: { L: [0.3, 0.92, 0.1], R: [-0.3, 0.92, 0.1], faceL: [0.8, 0, 0.6], faceR: [-0.8, 0, 0.6], len: 0.15 } },
    fore: {
      L: { S: q(1190, 520, 0.18), E: q(1130, 560, 0.22), K: q(1330, 600, 0.22), F: q(1440, 740, 0.21), P: q(1470, 800, 0.21) },
      R: { S: q(1150, 520, -0.18), E: q(1100, 640, -0.2), K: q(1300, 735, -0.13), F: q(1240, 890, -0.1), P: q(1170, 910, -0.09) },
    },
    hind: {
      L: { H: q(560, 560, 0.19), T: q(700, 700, 0.23), C: q(590, 1000, 0.2), F: q(740, 1180, 0.2), P: P(770, 1240, 0.2) },
      R: { H: q(530, 560, -0.19), T: q(670, 790, -0.24), C: q(455, 890, -0.17), F: q(540, 1180, -0.18), P: P(585, 1240, -0.18) },
    },
  };
}

/** The youth's joints: down on his right knee before the horse's right flank, leaning back on the rope. */
export function joints() {
  return {
    s: 1.43, pelvis: [-0.61, 0.62, -0.35], pelvisFront: [0.1, 0.15, 0.98], pelvisUp: [-0.1, 0.95, -0.3],
    neck: [-0.72, 1.24, -0.68], chestFront: [-0.2, 0.25, 0.94],
    hip: { L: [-0.5, 0.63, -0.33], R: [-0.72, 0.6, -0.37] }, knee: { L: [-0.32, 0.55, 0.36], R: [-0.63, 0.12, 0.23] }, ankle: { L: [-0.11, 0.12, 0.8], R: [-0.63, 0.16, -0.4] },
    kneeFront: { L: [-0.3, 0.8, 0.5], R: [0, -0.3, 0.95] },
    sh: { L: [-0.47, 1.28, -0.62], R: [-0.92, 1.17, -0.77] }, el: { L: [-0.47, 1.46, -0.21], R: [-0.83, 0.99, -0.37] }, wr: { L: [-0.36, 1.66, 0.13], R: [-0.64, 1.21, -0.07] },
    foot: { L: { toe: [0.2, -0.3, 0.93], up: [-0.1, 0.9, 0.3] }, R: { toe: [0.1, -0.6, -0.8], up: [0, -0.8, 0.6], bend: 30 } },
    hand: { L: { dir: [0.1, 0.4, 0.9], back: [-0.5, 0.75, -0.3], kind: 'grip' }, R: { dir: [0.3, 0.4, 0.85], back: [-0.7, 0.6, 0], kind: 'grip' } },
    head: { at: [-0.87, 1.43, -0.68], look: [0.45, 0.35, 0.82], up: [-0.1, 0.93, -0.35], hair: { seed: 41, wind: [0, -0.2, -0.6], len: 0.06 } },
  };
}
export const youth = () => man(joints());

export const slab = () => box([0, -0.12, 0], [0.75 - 0.012, 0.12 - 0.012, 1.31 - 0.012], 0.012);
export const draft = () => { const h = horse(pose()); return union(0.002, add(h.flesh, Object.values(hooves(h, { shod: true })).map((q) => [q.field, 0.008])), youth().field, slab()); };
export const VIEWS = {
  2: { cam: CAM, photo: '.shots/w4-horse-kit/refs/anichkov-02.jpg', crop: [110, 30, 800, 630, 1.2] },
  25: { cam: camera({ eye: [-5.235, -1.136, 1.375], yaw: -74.27, pitch: -23.46, focal: 1228, roll: 3.48, cx: 480, cy: 360 }), photo: '.shots/w4-klodt-groups/refs/big/c-t4-25.jpg', crop: [120, 10, 940, 650, 1] },
  10: { cam: camera({ eye: [-3.426, -0.877, 2.995], yaw: -49.45, pitch: -30.59, focal: 1199, roll: 4.07, cx: 480, cy: 360 }), photo: '.shots/w4-klodt-groups/refs/big/c-t4-10.jpg', crop: [140, 0, 960, 720, 0.9] },
  49: { cam: camera({ eye: [-1.63, -0.75, 0.404], yaw: -85.42, pitch: -55.63, focal: 801, roll: 2.79, cx: 480, cy: 360 }), photo: '.shots/w4-klodt-groups/refs/big/c-t4-49.jpg', crop: [0, 60, 960, 620, 1.1] },
};
void V; void hash; void skin; void lock; void sheet; void folds; void strapOn; void cast; void man; void headstall; void rope;
